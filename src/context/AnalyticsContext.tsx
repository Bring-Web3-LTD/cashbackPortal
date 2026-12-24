import { FC, createContext, useEffect, ReactNode, useCallback, useRef } from 'react';
import analytics from '../api/analytics';
import { useWalletAddress } from '../hooks/useWalletAddress';

type EventName =
    | "retailer_open"
    | "retailer_shop"
    | "rewards_open"
    | "popup_close"
    | "clear_selection"
    | "search_input"
    | "search_select"
    | "history_expand"
    | "category_select"
    | "claim_open"
    | "claim_submit"
    | "claim_accepted"
    | "claim_failed"
    | "topbar_back"
    | "page_view"
    | "open_in_app_click"
    | "open_in_app_download"

interface AnalyticsEvent {
    category: "user_action" | "system";
    action?: "click" | "input" | "select" | "request";
    details?: unknown;
    process?: string;
    // Extra fields are forwarded verbatim to the backend analytics payload.
    [key: string]: unknown;
}

export interface AnalyticsContextType {
    sendAnalyticsEvent: (name: EventName, event: AnalyticsEvent) => Promise<void>;
}

export const AnalyticsContext = createContext<AnalyticsContextType | undefined>(undefined);

interface Props {
    children: ReactNode
    platform: string
    location: string
    userId: string
    flowId: string
}

export const AnalyticsProvider: FC<Props> = ({ children, platform, location, flowId, userId }) => {
    const effectRan = useRef('')
    const sentEntrySource = useRef<string | null>(null)
    const { walletAddress, entrySource } = useWalletAddress()

    const sendBackendEvent = useCallback(async (name: EventName, event: AnalyticsEvent) => {

        if (event.details && typeof event.details === 'object' && !Array.isArray(event.details)) {
            const tmpEvent = structuredClone({ ...event, ...event.details })
            delete tmpEvent.details
            event = tmpEvent
        }

        const backendEvent: Parameters<typeof analytics>[0] = {
            ...event,
            type: name,
            platform,
            userId,
            flowId,
        }

        if (walletAddress) backendEvent.walletAddress = walletAddress

        try {
            return await analytics(backendEvent)
        } catch (error) {
            console.error('BRING: Error sending analytics event', error)
            return { success: false, error }
        }
    }, [flowId, platform, walletAddress, userId])

    useEffect(() => {
        if (window.origin.includes('localhost')) {
            return
        }

        // Sent once per open, so that counting it counts opens and not pages.
        // It changes only when the app's wallet was found late: the portal then
        // opens in place of the "open in the app" screen, which is a new view.
        const newEntrySource = entrySource !== sentEntrySource.current ? entrySource : null

        if (effectRan.current === location && !newEntrySource) return

        const details: { [key: string]: string } = {
            // No query string: it holds the session token and the campaign params
            // The path comes from the layout, not from the address bar: an
            // unknown path is whatever was typed (it can hold an address, an
            // email or a token), so the layout sends a fixed one for it.
            pageLocation: window.location.origin + location,
            pagePath: location,
            pageTitle: document.title,
            parentLocation: location
        }

        sendBackendEvent('page_view', {
            category: 'system',
            details,
            ...(newEntrySource && { entrySource: newEntrySource })
        })

        effectRan.current = location
        if (newEntrySource) sentEntrySource.current = newEntrySource
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location, entrySource]);

    const sendAnalyticsEvent = async (name: EventName, event: AnalyticsEvent): Promise<void> => {

        if (window.origin.includes('localhost')) return

        await sendBackendEvent(name, event)
    };

    return (
        <AnalyticsContext.Provider value={{ sendAnalyticsEvent }}>
            {children}
        </AnalyticsContext.Provider>
    );
};
