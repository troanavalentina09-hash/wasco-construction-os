import path from "node:path";
import AdmZip from "adm-zip";

function safeEntry(name) {
  const normalized = String(name).replaceAll("\\", "/");
  return normalized && !normalized.startsWith("/") && !/^[A-Za-z]:\//.test(normalized) && !normalized.split("/").includes("..");
}

export async function extractCadFromZip(buffer, requestedMainEntry = null) {
  const zip = new AdmZip(buffer);
  const entries = zip.getEntries().filter((entry) => !entry.isDirectory).map((entry) => entry.entryName);
  const unsafe = entries.find((entry) => !safeEntry(entry));
  if (unsafe) throw new Error(`Arhiva ZIP conține o cale nesigură: ${unsafe}`);
  const cadEntries = entries.filter((entry) => /\.(dwg|dxf)$/i.test(entry));
  if (!cadEntries.length) throw new Error("Arhiva nu conține niciun fișier DWG sau DXF.");

  let mainEntry = null;
  if (requestedMainEntry) {
    const expected = String(requestedMainEntry).replaceAll("\\", "/");
    mainEntry = cadEntries.find((entry) => entry === expected) ?? null;
    if (!mainEntry) throw new Error(`Fișierul principal ${requestedMainEntry} nu există în arhivă.`);
  }
  if (!mainEntry) {
    mainEntry = [...cadEntries].sort((a, b) => {
      const depth = (x) => x.split("/").length;
      const ad = depth(a); const bd = depth(b);
      if (ad !== bd) return ad - bd;
      const aXref = /(?:^|\/)(xref|xrefs|ref|refs)(?:\/|$)/i.test(a) ? 1 : 0;
      const bXref = /(?:^|\/)(xref|xrefs|ref|refs)(?:\/|$)/i.test(b) ? 1 : 0;
      if (aXref !== bXref) return aXref - bXref;
      return a.localeCompare(b);
    })[0];
  }

  const entry = zip.getEntry(mainEntry);
  if (!entry) throw new Error(`Fișierul principal ${mainEntry} nu poate fi citit din arhivă.`);
  return {
    buffer: entry.getData(),
    fileName: path.basename(mainEntry),
    mainEntry,
    cadEntries,
    warnings: cadEntries.length > 1
      ? [`Pachetul conține ${cadEntries.length} fișiere CAD. V1 analizează desenul principal „${mainEntry}”; XREF-urile externe sunt inventariate, dar nu sunt încă îmbinate geometric.`]
      : [],
  };
}
