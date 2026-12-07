"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Barcode,
  Check,
  FileImage,
  ImagePlus,
  Link2,
  LoaderCircle,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import Navbar from "@/app/components/layout/Navbar";
import ProductLibrary from "@/app/components/Library/ProductLibrary";
import { useProductUpload } from "@/app/hooks/use-product-upload";
import { addAnalysisToLibrary, persistProductLibrary, useProductLibrary } from "@/app/lib/product-store";
import { barcodeLookupResponseSchema } from "@/app/lib/validations";
import type { ProductAnalysisResult } from "@/app/types/product";

type SelectedImage = {
  id: string;
  file: File;
  preview: string;
};

const acceptedImage = /\.(jpe?g|png|webp)$/i;
const maximumImages = 5;

async function createBarcodeReaders() {
  const { BrowserMultiFormatOneDReader, BrowserQRCodeReader } = await import("@zxing/browser");
  return {
    qr: new BrowserQRCodeReader(),
    linear: new BrowserMultiFormatOneDReader(),
  };
}

function analysisFields(result: ProductAnalysisResult) {
  const analysis = result.analysis;
  const fields: Array<[string, string | null | undefined]> = [
    ["Overview", analysis.overview],
    ["Purpose", result.product.purpose],
    ["Manufacturer", result.product.manufacturer],
    ["Category", result.product.category?.name],
    ["Packaging information", analysis.packagingInfo],
    ["Ingredients", analysis.ingredients],
    ["Allergens", analysis.allergens],
    ["Warnings", analysis.warnings],
    ["Usage instructions", analysis.usageInstructions],
    ["Storage instructions", analysis.storageInstructions],
    ["Nutrition", analysis.nutritionalInfo],
    ["Materials", analysis.materials],
    ["Specifications", analysis.specifications],
    ["Manufacturing date", analysis.manufacturingDate?.slice(0, 10) ?? null],
    ["Expiry date", analysis.expiryDate?.slice(0, 10) ?? null],
    ["Shelf life", analysis.shelfLifeInfo],
  ];
  return fields.filter((field): field is [string, string] => Boolean(field[1]));
}

export default function ScannerWorkspace() {
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [productText, setProductText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [barcodeOpen, setBarcodeOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [barcodeBusy, setBarcodeBusy] = useState(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);
  const [barcodeStatus, setBarcodeStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const barcodeImageInput = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const dragDepth = useRef(0);
  const imagesRef = useRef(images);
  const barcodeRequestInProgress = useRef(false);
  const router = useRouter();
  const { data: libraryData, setData: setLibraryData, ready: libraryReady } = useProductLibrary();
  const { result, isAnalyzing, error: analysisError, analyzeImages, setResult } = useProductUpload();
  imagesRef.current = images;

  useEffect(
    () => () => {
      imagesRef.current.forEach((image) => URL.revokeObjectURL(image.preview));
    },
    [],
  );

  function addFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    const validFiles = files.filter(
      (file) =>
        ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
        acceptedImage.test(file.name) &&
        file.size > 0 &&
        file.size <= 8 * 1024 * 1024,
    );
    if (validFiles.length !== files.length) {
      setUploadError("Use JPEG, PNG, or WebP images smaller than 8 MB each.");
    } else {
      setUploadError(null);
    }

    const remainingSlots = maximumImages - imagesRef.current.length;
    if (remainingSlots <= 0) {
      setUploadError("A scan can include up to five photos.");
      return;
    }
    if (validFiles.length > remainingSlots) {
      setUploadError("A scan can include up to five photos.");
    }

    const additions = validFiles
      .slice(0, remainingSlots)
      .map((file) => ({
        id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: URL.createObjectURL(file),
      }));

    if (additions.length > 0) {
      setImages((current) => [...current, ...additions]);
      setResult(null);
      setBarcodeStatus(null);
    }
  }

  const saveAndOpenProduct = useCallback((saved: ProductAnalysisResult) => {
    const updatedLibrary = addAnalysisToLibrary(libraryData, saved);
    setLibraryData(updatedLibrary);
    setUploadError(null);
    try {
      persistProductLibrary(updatedLibrary);
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? `Saved to your database, but the browser library could not be cached: ${error.message}`
          : "Saved to your database, but the browser library could not be cached.",
      );
    }
    setResult(saved);
    const category = updatedLibrary.categories.find(
      (entry) =>
        entry.databaseId === saved.product.category?.id ||
        entry.name.toLowerCase() === saved.product.category?.name.toLowerCase(),
    );
    const categoryId = category?.id ?? saved.product.category?.slug ?? "other-products";
    router.push(
      `/categories/${encodeURIComponent(categoryId)}?scanId=${encodeURIComponent(saved.scan.id)}`,
    );
  }, [libraryData, router, setLibraryData, setResult]);

  const lookupBarcode = useCallback(async (code: string, scanImage?: File) => {
    if (barcodeRequestInProgress.current) return;
    barcodeRequestInProgress.current = true;
    setBarcodeBusy(true);
    setBarcodeError(null);
    setBarcodeStatus(null);

    try {
      let response: Response;
      if (scanImage) {
        const formData = new FormData();
        formData.set("code", code);
        formData.set("image", scanImage);
        response = await fetch("/api/scan", { method: "POST", body: formData });
      } else {
        response = await fetch("/api/scan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code }),
        });
      }
      const body: unknown = await response.json();
      if (!response.ok) {
        const apiError =
          body && typeof body === "object" && "error" in body &&
          body.error && typeof body.error === "object" && "message" in body.error
            ? body.error.message
            : null;
        throw new Error(typeof apiError === "string" ? apiError : "Barcode lookup failed.");
      }

      const data =
        body && typeof body === "object" && "data" in body ? body.data : null;
      const parsed = barcodeLookupResponseSchema.safeParse(data);
      if (!parsed.success) throw new Error("The barcode service returned an invalid response.");

   if (parsed.data.found && parsed.data.result) {
  saveAndOpenProduct(parsed.data.result);
  setBarcodeOpen(false);
} else {
  setBarcodeOpen(false);
  setBarcodeStatus("Product not found in the barcode database. Identifying it with AI...");

  if (scanImage) {
    const saved = await analyzeImages([scanImage], "");
    if (saved) {
      setBarcodeStatus(null);
      saveAndOpenProduct(saved);
    }
  } else {
    setBarcodeStatus(
      "Product not found. Please add a product photo to continue with AI identification.",
    );
  }
}

    } catch (caught) {
      setBarcodeError(
        caught instanceof Error ? caught.message : "Barcode lookup failed. Try again.",
      );
    } finally {
      setBarcodeBusy(false);
      barcodeRequestInProgress.current = false;
    }
  }, [saveAndOpenProduct]);

  useEffect(() => {
    if (!barcodeOpen || !cameraActive) return;
    let active = true;
    let interval: number | undefined;
    let stream: MediaStream | null = null;
    const videoElement = videoRef.current;

    async function startCameraScanner() {
      if (!navigator.mediaDevices?.getUserMedia || !videoElement) {
        setBarcodeError("Camera scanning is unavailable in this browser. You can scan a selected photo instead.");
        return;
      }

      try {
        const readers = await createBarcodeReaders();
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        videoElement.srcObject = stream;
        await videoElement.play();
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Camera preview is unavailable.");

        interval = window.setInterval(() => {
          if (!active || videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
          canvas.width = videoElement.videoWidth;
          canvas.height = videoElement.videoHeight;
          context.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

          let code: string | null = null;
          try {
            code = readers.qr.decodeFromCanvas(canvas).getText();
          } catch {
            try {
              code = readers.linear.decodeFromCanvas(canvas).getText();
            } catch {
              return;
            }
          }

          if (code) {
            active = false;
            if (interval) window.clearInterval(interval);
            stream?.getTracks().forEach((track) => track.stop());
            canvas.toBlob(
              (blob) => {
                const scanImage = blob
                  ? new File([blob], "product-camera-scan.jpg", { type: "image/jpeg" })
                  : undefined;
                void lookupBarcode(code, scanImage);
              },
              "image/jpeg",
              0.9,
            );
          }
        }, 200);
      } catch {
        stream?.getTracks().forEach((track) => track.stop());
        if (videoElement?.srcObject === stream) videoElement.srcObject = null;
        if (active) {
          setBarcodeError("Camera access is unavailable. You can scan a selected photo instead.");
        }
      }
    }

    void startCameraScanner();
    return () => {
      active = false;
      if (interval) window.clearInterval(interval);
      stream?.getTracks().forEach((track) => track.stop());
      if (videoElement?.srcObject === stream) videoElement.srcObject = null;
    };
  }, [barcodeOpen, cameraActive, lookupBarcode]);

  async function scanSelectedPhotos() {
    if (images.length === 0) {
      setBarcodeError("Add a product photo first, then scan its barcode.");
      return;
    }

    setBarcodeBusy(true);
    setBarcodeError(null);
    try {
      const readers = await createBarcodeReaders();
      let code: string | null = null;
      let codeImage: File | undefined;

      for (const image of images) {
        const imageUrl = URL.createObjectURL(image.file);
        try {
          try {
            code = (await readers.qr.decodeFromImageUrl(imageUrl)).getText();
          } catch {
            code = (await readers.linear.decodeFromImageUrl(imageUrl)).getText();
          }
          if (code) {
            codeImage = image.file;
            break;
          }
        } catch {
          // A photo without a readable barcode is an expected scan result.
        } finally {
          URL.revokeObjectURL(imageUrl);
        }
      }

      if (code) {
        await lookupBarcode(code, codeImage);
      } else {
        setBarcodeError("No readable barcode or QR code was found in the selected photos.");
      }
    } catch {
      setBarcodeError("The selected photos could not be scanned. Try another image.");
    } finally {
      setBarcodeBusy(false);
    }
  }

  async function submitAnalysis() {
    setBarcodeStatus(null);
    setUploadError(null);
    const saved = await analyzeImages(images.map((image) => image.file), productText.trim());
    if (saved) saveAndOpenProduct(saved);
  }

  function handleDragEnter(event: DragEvent<HTMLElement>) {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    if (Array.from(event.dataTransfer.types).includes("Files")) event.preventDefault();
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    dragDepth.current -= 1;
    if (dragDepth.current <= 0) {
      dragDepth.current = 0;
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function removeImage(id: string) {
    setImages((current) => {
      const removed = current.find((image) => image.id === id);
      if (removed) URL.revokeObjectURL(removed.preview);
      return current.filter((image) => image.id !== id);
    });
  }

  return (
    <div className="app-shell">
      <Navbar />
      <div className="scanner-page">
        <div className="scanner-columns">
          <main
            className={`scanner-main-area${isDragging ? " is-dragging" : ""}`}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <div className="scanner-heading">
              <div className="scanner-heading-copy">
                <span className="heading-icon"><Sparkles size={16} /></span>
                <span className="eyebrow">YOUR PERSONAL PRODUCT GUIDE</span>
              </div>
              <h1>Understand Any Product</h1>
              <p>
                Get to know what’s inside the things you use every day. Add a product photo or scan
                its barcode to get started.
              </p>
            </div>

            <section className="scanner-card" aria-label="Product scanner">
              <div className="card-title-row">
                <div>
                  <h2>Start with a product</h2>
                  <p>Use one or more photos, and optionally add a name to guide identification.</p>
                </div>
                <span className="private-label"><ShieldCheck size={14} /> Secure upload</span>
              </div>

              <div
                className={`upload-zone${images.length ? " has-images" : ""}`}
                onClick={(event) => {
                  if (!(event.target as HTMLElement).closest("button")) fileInput.current?.click();
                }}
              >
                <input
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="visually-hidden"
                  multiple
                  onChange={(event) => {
                    if (event.currentTarget.files) addFiles(event.currentTarget.files);
                    event.currentTarget.value = "";
                  }}
                  ref={fileInput}
                  type="file"
                />
                {images.length > 0 ? (
                  <>
                    <div className="preview-grid">
                      {images.map((image) => (
                        <div className="image-preview" key={image.id}>
                          {/* Blob previews are local to this browser and are never uploaded. */}
                          <Image
                            alt={image.file.name}
                            fill
                            sizes="112px"
                            src={image.preview}
                            unoptimized
                          />
                          <button
                            aria-label={`Remove ${image.file.name}`}
                            className="remove-image"
                            onClick={() => removeImage(image.id)}
                            type="button"
                          >
                            <X size={14} />
                          </button>
                          <span className="preview-name">{image.file.name}</span>
                        </div>
                      ))}
                      <button
                        className="add-image-tile"
                        onClick={() => fileInput.current?.click()}
                        type="button"
                      >
                        <ImagePlus size={19} />
                        <span>Add photo</span>
                      </button>
                    </div>
                    <p className="upload-hint">Add another view for a more complete product record.</p>
                  </>
                ) : (
                  <button
                    className="upload-prompt"
                    onClick={() => fileInput.current?.click()}
                    type="button"
                  >
                    <span className="upload-icon"><Upload size={20} /></span>
                    <span className="upload-title">Drop product photos here</span>
                    <span className="upload-description">or click to browse your files</span>
                    <span className="file-types"><FileImage size={14} /> JPG, PNG or WEBP · Multiple photos supported</span>
                  </button>
                )}
              </div>

              <div className="form-divider"><span>OR</span></div>
              <label className="field-label" htmlFor="product-input">Optional product name or URL</label>
              <div className="text-input-wrap">
                <Link2 size={17} />
                <input
                  autoComplete="off"
                  id="product-input"
                  onChange={(event) => setProductText(event.target.value)}
                  placeholder="e.g. Daily face moisturizer or a product link"
                  value={productText}
                />
                {productText && (
                  <button
                    aria-label="Clear product name or URL"
                    className="clear-input"
                    onClick={() => setProductText("")}
                    type="button"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <div className="scanner-actions">
                <button
                  className="button button-outline"
                  onClick={() => {
                    setBarcodeError(null);
                    setCameraActive(false);
                    setBarcodeOpen(true);
                  }}
                  type="button"
                >
                  <Barcode size={17} /> Scan barcode
                </button>
                <button
                  className="button button-primary"
                  disabled={images.length === 0 || isAnalyzing || !libraryReady}
                  onClick={submitAnalysis}
                  type="button"
                >
                  {isAnalyzing ? "Analyzing..." : "Analyze Product"}
                  {isAnalyzing ? <LoaderCircle className="spinning" size={17} /> : <ScanLine size={17} />}
                </button>
              </div>
              <p className="data-note">
                <AlertCircle size={14} />
                Photos are sent to Cloudinary and OpenRouter, then saved with your scan history.
              </p>
              {uploadError && <p className="form-error" role="alert">{uploadError}</p>}
              {analysisError && <p className="form-error" role="alert">{analysisError}</p>}
              {barcodeStatus && <p className="scan-success" role="status">{barcodeStatus}</p>}
            </section>
            {result && (
              <section className="analysis-result" aria-live="polite">
                <div className="analysis-result-heading">
                  <div>
                    <p className="eyebrow">PRODUCT ANALYSIS</p>
                    <h2>{result.product.name}</h2>
                    <p>
                      {[result.product.brand, result.product.category?.name]
                        .filter(Boolean)
                        .join(" · ") || "Product details"}
                    </p>
                  </div>
                  <span className="analysis-scan-date">
                    Scan saved {new Date(result.scan.scannedAt).toLocaleDateString()}
                  </span>
                </div>
                {analysisFields(result).length > 0 ? (
                  <dl className="analysis-fields">
                    {analysisFields(result).map(([label, value]) => (
                      <div className="analysis-field" key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="analysis-empty">
                    No readable label details were returned. Try adding a clearer photo of the packaging.
                  </p>
                )}
                {result.analysis.uncertaintyNotes && (
                  <p className="analysis-uncertainty" role="note">
                    Some information is uncertain: {result.analysis.uncertaintyNotes}
                  </p>
                )}
              </section>
            )}
            <div className="drag-overlay" aria-hidden="true">
              <span className="drag-overlay-icon"><Upload size={25} /></span>
              <strong>Drop photos anywhere in this workspace</strong>
              <span>JPG, PNG or WEBP · add multiple images</span>
            </div>
            <footer className="scanner-footer">
              <span>ProductIQ is designed to help you make informed decisions.</span>
              <span><Check size={14} /> No account needed to get started</span>
            </footer>
          </main>
          <ProductLibrary />
        </div>
      </div>

      {barcodeOpen && (
        <div className="modal-backdrop" onClick={() => setBarcodeOpen(false)} role="presentation">
          <section
            aria-labelledby="barcode-title"
            aria-modal="true"
            className="product-modal barcode-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <button className="modal-close" onClick={() => setBarcodeOpen(false)} aria-label="Close">
              <X size={18} />
            </button>
            <span className="notice-modal-icon"><Barcode size={24} /></span>
            <p className="eyebrow">BARCODE & QR SCANNER</p>
            <h2 id="barcode-title">Scan a product code</h2>
            <p className="modal-copy">
              Point your camera at a barcode or QR code, or scan the photos you already selected.
            </p>
            <video aria-label="Live barcode scanner" className="barcode-video" muted playsInline ref={videoRef} />
            <div className="barcode-actions">
              <button
                className="button button-outline"
                disabled={barcodeBusy}
                onClick={() => {
                  setBarcodeError(null);
                  setCameraActive((active) => !active);
                }}
                type="button"
              >
                <Barcode size={16} /> {cameraActive ? "Stop camera" : "Start camera"}
              </button>
            </div>
            {barcodeBusy && <p className="scan-progress" role="status"><LoaderCircle className="spinning" size={16} /> Looking up product…</p>}
            {barcodeError && <p className="form-error" role="alert">{barcodeError}</p>}
            <div className="barcode-actions">
              <button
                className="button button-outline"
                disabled={barcodeBusy}
                onClick={scanSelectedPhotos}
                type="button"
              >
                <ScanLine size={16} /> Scan selected photos
              </button>
              <button
                className="button button-secondary"
                onClick={() => barcodeImageInput.current?.click()}
                type="button"
              >
                <ImagePlus size={16} /> Choose photo
              </button>
            </div>
            <input
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              capture="environment"
              className="visually-hidden"
              onChange={(event) => {
                if (event.currentTarget.files) addFiles(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
              ref={barcodeImageInput}
              type="file"
            />
            <button
              className="button button-secondary modal-done"
              onClick={() => {
                setCameraActive(false);
                setBarcodeOpen(false);
              }}
              type="button"
            >
              Close scanner
            </button>
          </section>
        </div>
      )}
    </div>
  );
}