import type { Finding, ParsedEmail } from "../types";

const EXECUTABLE = /\.(exe|scr|com|pif|bat|cmd|msi|msix|js|jse|vbs|vbe|wsf|wsh|hta|ps1|jar|lnk|cpl|reg|appx|dll|apk|sh)$/i;
const DOUBLE_EXT = /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|txt|csv|rtf|mp3|mp4|zip)\s*\.(exe|scr|com|pif|bat|cmd|js|vbs|hta|lnk|html?|iso|img|jar|msi)$/i;
const WEB_PAGE = /\.(html?|shtml|xhtml|svg|mht|mhtml)$/i;
const DISK_IMAGE = /\.(iso|img|vhdx?)$/i;
const ARCHIVE = /\.(zip|rar|7z|cab|gz|tar|ace|arj)$/i;
const MACRO_OFFICE = /\.(docm|xlsm|pptm|dotm|xltm|xlam|ppam|one)$/i;

export function checkAttachments(email: ParsedEmail): Finding[] {
  const findings: Finding[] = [];
  for (const raw of email.attachments) {
    // Strip right-to-left override characters that can disguise "gpj.exe" as "exe.jpg".
    const name = raw.replace(/[‎‏‪-‮⁦-⁩]/g, "").trim();
    const rtl = name !== raw.trim();

    if (DOUBLE_EXT.test(name) || rtl) {
      findings.push({
        id: "attachment-double-ext",
        category: "attachments",
        severity: "critical",
        title: "Disguised attachment",
        explanation: `"${name}" pretends to be a normal document but is really a program or web page. Do not open it.`,
        points: 40,
        evidence: name,
      });
    } else if (EXECUTABLE.test(name)) {
      findings.push({
        id: "attachment-executable",
        category: "attachments",
        severity: "critical",
        title: "Attachment is a program",
        explanation: `"${name}" is a program or script. Opening it could install malware on your computer.`,
        points: 35,
        evidence: name,
      });
    } else if (WEB_PAGE.test(name)) {
      findings.push({
        id: "attachment-html",
        category: "attachments",
        severity: "high",
        title: "Attachment is a web page",
        explanation: `"${name}" is a web page file. Scammers attach these because they open a fake login page right on your computer, avoiding link scanners.`,
        points: 25,
        evidence: name,
      });
    } else if (DISK_IMAGE.test(name)) {
      findings.push({
        id: "attachment-disk-image",
        category: "attachments",
        severity: "high",
        title: "Attachment is a disk image",
        explanation: `"${name}" is a disk image. Attackers use these to smuggle malware past security filters. Legitimate businesses rarely email them.`,
        points: 20,
        evidence: name,
      });
    } else if (MACRO_OFFICE.test(name)) {
      findings.push({
        id: "attachment-macro",
        category: "attachments",
        severity: "high",
        title: "Office file with macros",
        explanation: `"${name}" can contain macros, small programs that run when you click "Enable content". Never enable it for unexpected files.`,
        points: 20,
        evidence: name,
      });
    } else if (ARCHIVE.test(name)) {
      findings.push({
        id: "attachment-archive",
        category: "attachments",
        severity: "medium",
        title: "Compressed attachment",
        explanation: `"${name}" is a compressed file. These are often used to hide malware from scanners. Only open it if you expected it.`,
        points: 10,
        evidence: name,
      });
    }
  }
  return findings;
}
