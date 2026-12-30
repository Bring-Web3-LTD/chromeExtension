interface Message {
    action: 'INJECT' | 'GET_WALLET_ADDRESS' | 'CLOSE_POPUP' | 'GET_PAGE_LINKS' | 'WATCH_PURCHASE' | 'READ_PURCHASE'
    capturePage?: CapturePage
    domain?: string
    token?: string
    iframeUrl?: string
    page?: string
    userId?: string | undefined
    reason?: string
    path?: string
    referrers?: string[]
    flowId?: string
    placement?: PlacementConfig
    framed?: FrameModeOptions | null
    stylesheet?: string
    isSpaNavigation?: boolean
}

const sendMessage = (tabId: number, message: Message, maxRetries?: number, frameId?: number): Promise<any> => {
    maxRetries = maxRetries || 10;
    const baseDelay = 100; // 0.1 second
    const incrementalDelay = 20; // 0.02 seconds

    return new Promise((resolve, reject) => {
        const attemptSend = (attempt: number) => {
            // Check if tab exists using a more compatible method
            chrome.tabs.get(tabId, (tab) => {
                if (chrome.runtime.lastError) {
                    resolve(null);
                    return;
                }
                // Send message
                const options = frameId !== undefined ? { frameId } : {};
                chrome.tabs.sendMessage(tabId, { ...message, from: 'bringweb3' }, options, (response) => {
                    if (chrome.runtime.lastError) {
                        if (attempt < maxRetries - 1) {
                            setTimeout(() => attemptSend(attempt + 1), baseDelay + incrementalDelay * attempt);
                        } else {
                            resolve(null);
                        }
                    } else {
                        resolve(response || null);
                    }
                });
            });
        };
        attemptSend(0);
    });
};

export default sendMessage;