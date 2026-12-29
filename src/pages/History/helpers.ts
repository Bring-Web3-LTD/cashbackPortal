import i18n from 'i18next'
import { currencyFormat } from "../../config"

/** 0 when there is no dollar value: the history rows then show the token amount only. */
export const formatCurrency = (amount: number | null | undefined) => {
    if (amount == null || amount < 0) return 0

    if (currencyFormat === 'code') {
        return amount.toLocaleString(undefined, {
            style: "currency",
            currency: "USD",
            currencyDisplay: "code",
        }).split(/\s/).reverse().join(' ')
    }

    return amount.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
    })
}

export const formatDate = (date: string): string => {
    const format = new Date(date)

    return format.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    })
}

/**
 * Numeric form for the table's Date column, e.g. `16.5.2026`.
 *
 * The falsy guard is the one that matters: a deal carries `date` and
 * `startDate` as optional, so a row with neither reaches this as null or
 * undefined. `new Date(null)` is the epoch, not an invalid date, and would
 * render 1.1.1970 rather than an empty cell.
 */
export const formatShortDate = (date: string | null | undefined): string => {
    if (!date) return ''

    const d = new Date(date)
    if (Number.isNaN(d.getTime())) return ''

    return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
}

export const daysLeft = (date: string): number => {
    const targetDate: Date = new Date(date)

    const currentDate: Date = new Date()

    const timeDifference: number = targetDate.getTime() - currentDate.getTime()

    return Math.max(1, Math.ceil(timeDifference / (1000 * 60 * 60 * 24)))
}

/**
 * A pending purchase completes when its network approves it. The countdown
 * runs only toward an approval date the network gave; with no date, or once
 * that date has passed, the purchase is waiting on the network.
 */
const pendingStatus = (eligibleDate?: string | null): string => {
    const date = eligibleDate ? new Date(eligibleDate) : null
    if (!date || Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) return i18n.t('statusPendingApproval', 'Pending Approval')

    const days = daysLeft(eligibleDate as string)
    return `In ${days} ${days > 1 ? "days" : "day"}`
}

/** Whether formatStatus renders this API status as pending (a countdown or Pending Approval). */
export const isPendingStatus = (status: string): boolean =>
    !["claimed", "claimable", "cancelled"].includes(status)

export const formatStatus = (status: string, eligibleDate?: string | null) => {
    switch (status) {
        case "claimed":
            return "Claimed";
        // An APPROVED purchase: eligible, not yet claimed.
        case "claimable":
            return "Claimable";
        case "cancelled":
            return "Canceled";
        default:
            return pendingStatus(eligibleDate);
    }
}

interface Item {
    date: string
    action: string
    tokenAmount: number
    tokenSymbol: string
    correctionReason?: string
    description?: string
    retailerName?: string
}

export const createDescription = (item: Item) => {
    if (item.description) {
        return [formatDate(item.date), item.description]
    }

    switch (item.action) {
        case "PURCHASE_POSTED":
            return [formatDate(item.date),
            `${item.tokenAmount + " " + item.tokenSymbol} rewards for purchasing${item.retailerName ? ` at ${item.retailerName}` : ''}. Status: Pending for the end of the return period.`]
        case "PURCHASE_APPROVED":
            return [formatDate(item.date), `${item.tokenAmount + " " + item.tokenSymbol} eligible rewards for purchasing${item.retailerName ? ` at ${item.retailerName}` : ''}.`]
        case "PURCHASE_CORRECTED":
            return (
                [formatDate(item.date),
                `${item.tokenAmount + " " + item.tokenSymbol} — purchase corrected. ${item.correctionReason ? item.correctionReason : ""}`]
            )
        // The API sends this text as the description; this covers a row without one.
        case "PURCHASE_EXPIRED":
            return [formatDate(item.date), i18n.t('historyPurchaseExpired', 'Reward expired: no confirmation was received from the retailer.')]
        default:
            return ['']
    }
}