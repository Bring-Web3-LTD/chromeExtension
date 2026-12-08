import { useEffect, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import Markdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'
import { sendMessage, ACTIONS } from '../../utils/sendMessage'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import injectCashback from '../../utils/injectCashback'
import { ENV } from '../../config'

interface Props {
    className: string
    externalLinkClassName: string
}

/** The deal's terms (top general + retailer + general), loaded and rendered as markdown. */
const TermsMarkdown = ({ className, externalLinkClassName }: Props) => {
    const { walletAddress } = useWalletAddress()
    const {
        platformName,
        topGeneralTermsUrl,
        retailerTermsUrl,
        generalTermsUrl,
        maxCashback,
        cashbackSymbol,
        cashbackCurrency
    } = useRouteLoaderData('root') as LoaderData

    const [markdownContent, setMarkdownContent] = useState('')

    useEffect(() => {
        const controller = new AbortController()

        const loadAllMarkdown = async () => {
            try {
                const [topGeneral, retailer, general] = await Promise.all([
                    fetch(topGeneralTermsUrl, { signal: controller.signal }).then(res => res.text()),
                    fetch(retailerTermsUrl, { signal: controller.signal }).then(res => res.text()),
                    fetch(generalTermsUrl, { signal: controller.signal }).then(res => res.text())
                ])

                setMarkdownContent(injectCashback(topGeneral + retailer + general, { maxCashback, cashbackSymbol, cashbackCurrency }))
            } catch (error: unknown) {
                if (error instanceof Error && error.name !== 'AbortError') {
                    console.error("Error fetching markdown:", error)
                }
            }
        }

        loadAllMarkdown()

        return () => controller.abort()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return (
        <Markdown
            className={className}
            rehypePlugins={[rehypeRaw]}
            components={{
                a: ({ href, children, ...props }) => {
                    if (href?.startsWith('http')) {
                        const linkUrl = new URL(href)
                        linkUrl.searchParams.set('platform', platformName.toUpperCase())
                        linkUrl.searchParams.set('address', walletAddress || 'null')
                        if (ENV) {
                            linkUrl.searchParams.set('env', ENV)
                        }
                        // The extension opens the page, so this is a button, reachable by keyboard
                        return (
                            <button
                                type="button"
                                className={externalLinkClassName}
                                onClick={() => sendMessage({ action: ACTIONS.OPEN_CASHBACK_PAGE, url: linkUrl.toString() })}
                            >
                                {children}
                            </button>
                        )
                    }
                    return <a href={href} {...props}>{children}</a>
                }
            }}
        >
            {markdownContent}
        </Markdown>
    )
}

export default TermsMarkdown
