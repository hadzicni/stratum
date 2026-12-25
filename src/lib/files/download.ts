/** Lets the browser save what an address returns, without leaving the page. */
function download(href: string) {
  const link = document.createElement("a");
  link.href = href;
  // The server names the file.
  link.download = "";
  link.click();
}

export const downloadPage = (id: string) =>
  download(`/api/pages/${id}/markdown`);

export const EXPORT_HREF = "/api/export";

export const downloadEverything = () => download(EXPORT_HREF);
