import waitlist from "./waitlist.html?raw";

export function renderPage(document: string) {
  return new Response(document.replace("<!-- waitlist -->", () => waitlist), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
