import { buildCvHtml } from "@/lib/word"
import type { CvTemplateId } from "@/lib/cv-templates"

/**
 * The CV as a PDF, through the browser's own "Save as PDF", laid out by the
 * same template the Word export uses. The document title is the file name,
 * which is what browsers offer as the PDF's name.
 */
export function printCvAsPdf(text: string, filename: string, template?: CvTemplateId): void {
  if (typeof document === "undefined" || !(text ?? "").trim()) return
  const title = filename.replace(/\.pdf$/i, "").replace(/[<>&]/g, "")
  const html = buildCvHtml(text, template).replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
  const frame = document.createElement("iframe")
  frame.setAttribute("aria-hidden", "true")
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;"
  frame.srcdoc = html
  frame.onload = () => {
    const w = frame.contentWindow
    if (!w) return
    const previous = document.title
    document.title = title
    w.focus()
    w.print()
    window.setTimeout(() => { document.title = previous; frame.remove() }, 1500)
  }
  document.body.appendChild(frame)
}
