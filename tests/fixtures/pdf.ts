/** Small synthetic, text-only document with cross-reference offsets. */
export function syntheticResumePdf(
  lines = ["Synthetic candidate - TypeScript API testing"],
  { fontSize = 14, leading = 18 } = {},
) {
  const stream = `BT /F1 ${fontSize} Tf ${leading} TL 72 700 Td ${lines
    .map((line) => `(${line.replace(/[()\\]/g, "\\$&")}) Tj T*`)
    .join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let document = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = document.length;
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset.toString().padStart(10, "0") + " 00000 n \n";
  });
  const xref = document.length;
  return (
    document +
    `xref\n0 6\n0000000000 65535 f \n${offsets.join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  );
}

// Synthetic blank page encrypted for the browser password-required case.
export const encryptedPdfFixture =
  "JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgPDRlZjFlZjY4NGE+Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQgMQovS2lkcyBbIDQgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9NZWRpYUJveCBbIDAgMCA2MTIgNzkyIF0KL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKNSAwIG9iago8PAovViAyCi9SIDMKL0xlbmd0aCAxMjgKL1AgNDI5NDk2NzI5MgovRmlsdGVyIC9TdGFuZGFyZAovTyA8YjllZmY2OTMxOGI2OTNjMmE0YmI3YzMyMjhlNTk4NDQ2MTNjZDQ1M2NiMGNjMDY5NDBmNDk2ZGU2ZGNlODMwNz4KL1UgPDRlMGEyYWU5ODkxZjQyOWZjZTQwMDVkYmI3MGExNWQwMjhiZjRlNWU0ZTc1OGE0MTY0MDA0ZTU2ZmZmYTAxMDg+Cj4+CmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA1OSAwMDAwMCBuIAowMDAwMDAwMTE4IDAwMDAwIG4gCjAwMDAwMDAxNjcgMDAwMDAgbiAKMDAwMDAwMDI0MCAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDYKL1Jvb3QgMyAwIFIKL0luZm8gMSAwIFIKL0lEIFsgPDM1Mzg2NjMyNjMzMTMzMzk2NjM0MzEzMzY2MzY2MTM2NjUzNDY2MzkzMzM2MzAzODYzMzgzNTMxNjMzNTM5Mzc+IDwzNTM4NjYzMjYzMzEzMzM5NjYzNDMxMzM2NjM2NjEzNjY1MzQ2NjM5MzMzNjMwMzg2MzM4MzUzMTYzMzUzOTM3PiBdCi9FbmNyeXB0IDUgMCBSCj4+CnN0YXJ0eHJlZgo0NTUKJSVFT0YK";
