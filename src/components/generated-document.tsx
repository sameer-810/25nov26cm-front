import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, Download, FileText } from "lucide-react";

export interface GeneratedFile {
  blob: Blob;
  filename: string;
  html: string | null; // only web pages can be previewed
}

interface GeneratedDocumentProps {
  file: GeneratedFile;
  onBack: () => void;
}

export function GeneratedDocument({ file, onBack }: GeneratedDocumentProps) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file.blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <>
      {file.html !== null ? (
        // Sandboxed without same-origin: the template's own script can fit its text but can't reach the portal.
        <iframe
          title="Document preview"
          sandbox="allow-scripts"
          srcDoc={file.html}
          className="w-full h-[65vh] rounded-lg border bg-white"
          data-testid="iframe-document-preview"
        />
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" aria-hidden="true" />
          <p className="font-medium break-all">{file.filename}</p>
          <p className="text-sm mt-1">This type of file can't be previewed here. Download it to open it.</p>
        </div>
      )}
      <DialogFooter className="gap-2 sm:gap-0">
        <Button variant="outline" onClick={onBack} data-testid="button-edit-details">
          <ArrowLeft className="w-4 h-4 mr-2" /> Edit details
        </Button>
        <Button asChild>
          <a href={url || undefined} download={file.filename} data-testid="button-download-generated">
            <Download className="w-4 h-4 mr-2" /> Download
          </a>
        </Button>
      </DialogFooter>
    </>
  );
}
