import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Downloads a file on the web or saves/shares it on mobile.
 * @param fileName - The name of the file (e.g., "report.pdf")
 * @param blob - The file content as a Blob
 * @param mimeType - The MIME type (e.g., "application/pdf")
 */
export async function downloadFile(fileName: string, blob: Blob, mimeType: string) {
  try {
    if (Capacitor.isNativePlatform()) {
      // Logic for Mobile (Android/iOS)
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64data = reader.result as string; 
        // Remove the prefix (e.g., "data:application/pdf;base64,")
        const base64Content = base64data.split(',')[1];

        try {
          // Write file to Cache directory
          const result = await Filesystem.writeFile({
            path: fileName,
            data: base64Content,
            directory: Directory.Cache,
            recursive: true
          });

          // Share the file
          await Share.share({
            title: 'Compartir Reporte',
            text: `Aquí tienes el reporte: ${fileName}`,
            url: result.uri,
            dialogTitle: 'Compartir con...',
          });
        } catch (e) {
          console.error("Error saving/sharing file:", e);
          alert("Ocurrió un error al guardar el archivo.");
        }
      };
    } else {
      // Logic for Web
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a); // Required for Firefox
      a.click();
      setTimeout(() => {
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
      }, 100);
    }
  } catch (error) {
    console.error("Download error:", error);
  }
}
