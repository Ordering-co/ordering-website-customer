// The statuses of an order that is over: its chat is read-only and the inbox lists it with the finished ones.
export const CHAT_ENDED_STATUSES = [1, 2, 5, 6, 10, 11, 12, 15, 16, 17]

export const isChatEnded = (order) => CHAT_ENDED_STATUSES.includes(order?.status)
