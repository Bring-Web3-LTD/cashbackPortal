/**
 * Owns the claim flow for the desktop portal: the signature round-trip with the
 * wallet, the status modal it drives, and whether claiming is available at all.
 *
 * A provider rather than a plain hook because the flow answers the wallet's
 * SIGNATURE message. More than one surface offers the action - the claimable
 * card and the What's This modal - and two copies of the listener would each
 * answer that message and submit the same claim twice.
 */
import { createContext, useEffect, useRef, useState, ReactNode } from 'react'
import { useRouteLoaderData, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import StatusModal, { type StatusModalState } from '../components/Modals/StatusModal/StatusModal'
import claimInitiate from '../api/claim/initiate'
import claimSubmit from '../api/claim/submit'
import message from '../utils/message'
import { useAnalytics } from '../hooks/useAnalytics'
import { useWalletAddress } from '../hooks/useWalletAddress'
import { useBalance, selectEligible } from '../hooks/useBalance'
import { useClaimPreview } from '../hooks/useDevPreview'
import { formatCurrency } from '../pages/History/helpers'
import { ENV } from '../config'

export interface ClaimContextType {
    /** Starts the claim, or opens the guide when there is no wallet to sign. */
    claim: () => void
    /** No balance row, no threshold, under the threshold, or already claiming. */
    claimDisabled: boolean
    loading: boolean
}

export const ClaimContext = createContext<ClaimContextType | undefined>(undefined)

export const ClaimProvider = ({ children }: { children: ReactNode }) => {
    const { platform, cryptoSymbols, userId, flowId, isHub, noClaim, chromeStoreUrl } = useRouteLoaderData('root') as LoaderData
    const { walletAddress } = useWalletAddress()
    const { sendAnalyticsEvent } = useAnalytics()
    const queryClient = useQueryClient()
    const [searchParams] = useSearchParams()
    const limit = searchParams.get('limit') || Infinity

    const [statusOpen, setStatusOpen] = useState(false)
    const [claimStatus, setClaimStatus] = useState<StatusModalState>('loading')
    const [loading, setLoading] = useState(false)
    // What the claim was submitted for. The success card cannot read the live
    // amount: landing the claim invalidates the balance, and the refetch comes
    // back with the post-claim figure - zero - which then replaces the number
    // the user just claimed.
    const [submittedAmount, setSubmittedAmount] = useState<number | null>(null)
    // The asset and amount the signature was asked for. The submit and the
    // result use these, not the live balance: a refetch meanwhile can make the
    // first asset with a balance another one (or none, after the claim).
    const claimingRef = useRef<{ symbol: string; amount: number } | null>(null)
    const [submittedSymbol, setSubmittedSymbol] = useState<string | null>(null)
    // SIGNATURE is a broadcast: the wallet answers the page, and the reply
    // carries nothing tying it to the request that asked for it. This provider
    // wraps the whole desktop tree, so without this gate it also answers the
    // signature the pairing flow asked for and submits a claim with it.
    // A ref, not `loading`: the listener's closure would hold a stale copy.
    const awaitingSignatureRef = useRef(false)

    const { data: balance, isLoading } = useBalance()
    const eligible = selectEligible(balance)
    const claimPreview = useClaimPreview()

    const currentCryptoSymbol = eligible?.tokenSymbol || cryptoSymbols[0]
    // Only read once claiming is allowed, which means there is a balance row.
    const tokenAmount = eligible?.tokenAmount ?? 0
    const claimAmount = ENV === 'prod' ? tokenAmount : Math.min(tokenAmount, +limit)

    // Rounding the raw number renders 0.006 as "0.01", which reads as claimable
    // when it is under the minimum - so the guide shows the backend's string.
    const eligibleTokenAmount = eligible?.tokenAmountDisplay ?? '0.00'
    const eligibleTotalEstimatedUsd = formatCurrency(eligible?.totalEstimatedUsd ?? 0)

    // On a noClaim platform the button only opens the coming-soon dialog, so
    // no balance or threshold holds it back.
    const claimDisabled = !claimPreview && !noClaim && (
        isLoading ||
        !eligible ||
        typeof eligible.minimumClaimThreshold !== 'number' ||
        eligible.tokenAmount < eligible.minimumClaimThreshold ||
        loading
    )

    useEffect(() => {
        const handleMessage = async (event: MessageEvent) => {
            if (event.data?.to !== 'bringweb3' || event.origin === window.location.origin) {
                return; // Ignore messages from untrusted origins
            }
            // Not ours: the pairing flow (or any other surface) asked for it.
            if (!awaitingSignatureRef.current) return
            if (event.data.action === 'SIGNATURE') {
                awaitingSignatureRef.current = false
                const claiming = claimingRef.current
                if (!claiming) return
                const claimAmount = claiming.amount
                sendAnalyticsEvent('claim_submit', {
                    category: 'user_action',
                    details: claimAmount,
                    process: 'submit'
                })
                setSubmittedAmount(claimAmount)
                setSubmittedSymbol(claiming.symbol)
                setStatusOpen(true)
                const body: Parameters<typeof claimSubmit>[0] = {
                    walletAddress,
                    targetWalletAddress: walletAddress,
                    tokenSymbol: claiming.symbol,
                    tokenAmount: claimAmount,
                    signature: event.data.signature,
                    message: event.data.message,
                    platform,
                    userId,
                    flowId
                }
                if (event.data.key) body.key = event.data.key
                const res = await claimSubmit(body)

                if (res?.ok) {
                    setClaimStatus('success')
                    sendAnalyticsEvent('claim_accepted', {
                        category: 'system',
                        action: 'request',
                        details: claimAmount,
                    })
                    queryClient.invalidateQueries({ queryKey: ["balance", walletAddress] })
                } else {
                    setClaimStatus('failure')
                    sendAnalyticsEvent('claim_failed', {
                        category: 'system',
                        action: 'request',
                        details: `${claimAmount}, ${res}`,
                    })
                }
                setLoading(false)
            } else if (event.data.action === 'ABORT_SIGN_MESSAGE') {
                awaitingSignatureRef.current = false
                setLoading(false)
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [platform, queryClient, sendAnalyticsEvent, walletAddress]);

    // Asks the API for the message to sign, then hands it to the parent page.
    const signMessage = async () => {
        setLoading(true)

        const res = await claimInitiate({
            platform,
            walletAddress,
            targetWalletAddress: walletAddress,
            tokenSymbol: currentCryptoSymbol,
            tokenAmount: claimAmount,
            userId,
            flowId
        })

        sendAnalyticsEvent('claim_open', {
            category: 'user_action',
            action: 'click',
            details: claimAmount,
            process: 'initiate'
        })

        const messageToSign = res?.messageToSign

        if (!messageToSign) {
            setLoading(false)
            return
        }

        // Armed only here, so the listener answers this request and no other.
        awaitingSignatureRef.current = true
        claimingRef.current = { symbol: currentCryptoSymbol, amount: claimAmount }
        message({ messageToSign, amount: claimAmount, action: 'SIGN_MESSAGE', tokenSymbol: currentCryptoSymbol })
    }

    // The platform pays out itself (and the backend refuses claims), so the
    // button explains that claiming is coming soon. Otherwise, no wallet to
    // sign with in the hub, so claiming there opens the guide to installing
    // one rather than starting a signature that cannot finish.
    const claim = () => {
        // Dev preview only enables the look; there is no balance to sign for.
        if (claimPreview) return
        if (!noClaim && !isHub) return signMessage()
        setClaimStatus(noClaim ? 'comingSoon' : 'claim')
        setStatusOpen(true)
    }

    return (
        <ClaimContext.Provider value={{ claim, claimDisabled, loading }}>
            {children}
            <StatusModal
                status={claimStatus}
                tokenSymbol={claimStatus === 'claim' ? currentCryptoSymbol : submittedSymbol ?? currentCryptoSymbol}
                amount={claimStatus === 'claim'
                    ? `${eligibleTokenAmount} ${currentCryptoSymbol}`
                    : `${submittedAmount ?? claimAmount} ${submittedSymbol ?? currentCryptoSymbol}`}
                usdValue={eligibleTotalEstimatedUsd || undefined}
                claimUrl={chromeStoreUrl}
                address={walletAddress}
                open={statusOpen}
                closeFn={() => {
                    setStatusOpen(false)
                    setClaimStatus('loading')
                    setSubmittedAmount(null)
                    setSubmittedSymbol(null)
                }}
            />
        </ClaimContext.Provider>
    )
}
