"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { IntegrityEvent, IntegrityEventType, IntegrityReport, IntegrityWarning } from "./types";

interface UseAttentionMonitorProps {
  isActive: boolean;
  webcamStream: MediaStream | null;
  screenStream: MediaStream | null;
  requireFullscreen?: boolean;
  onSpeakWarning?: (warningMessage: string) => void;
}

export const MAX_ATTENTION_VIOLATIONS = 3;

export function useAttentionMonitor({
  isActive,
  webcamStream,
  screenStream,
  requireFullscreen = true,
  onSpeakWarning,
}: UseAttentionMonitorProps) {
  const [tabSwitches, setTabSwitches] = useState<number>(0);
  const [fullscreenExits, setFullscreenExits] = useState<number>(0);
  const [faceNotDetectedCount, setFaceNotDetectedCount] = useState<number>(0);
  const [multipleFacesCount, setMultipleFacesCount] = useState<number>(0);
  const [attentionWarnings, setAttentionWarnings] = useState<number>(0);
  const [screenShareInterruptions, setScreenShareInterruptions] = useState<number>(0);
  const [activeWarning, setActiveWarning] = useState<IntegrityWarning | null>(null);
  const [events, setEvents] = useState<IntegrityEvent[]>([]);

  // Live real-time checklist states
  const [isFaceDetected, setIsFaceDetected] = useState<boolean>(true);
  const [isSinglePerson, setIsSinglePerson] = useState<boolean>(true);
  const [isLookingAtScreen, setIsLookingAtScreen] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [cameraBrightness, setCameraBrightness] = useState<number>(100);
  const [isLightingAdequate, setIsLightingAdequate] = useState<boolean>(true);

  const lastSpokenWarningTimeRef = useRef<number>(0);
  const videoElemRef = useRef<HTMLVideoElement | null>(null);
  const canvasElemRef = useRef<HTMLCanvasElement | null>(null);
  const consecutiveNoFaceRef = useRef<number>(0);
  const consecutiveMultiFaceRef = useRef<number>(0);
  const consecutiveLookAwayRef = useRef<number>(0);
  const consecutiveLowLightRef = useRef<number>(0);
  const blankFrameRetriesRef = useRef<number>(0);

  const triggerWarning = useCallback(
    (
      type: IntegrityEventType,
      title: string,
      message: string,
      spokenText: string,
      severity: "LOW" | "MEDIUM" | "HIGH"
    ) => {
      const now = Date.now();
      const newEvent: IntegrityEvent = {
        id: `${type}-${now}`,
        type,
        timestamp: new Date(),
        severity,
        message,
      };

      setEvents((prev) => [...prev.slice(-30), newEvent]);
      setActiveWarning({
        type,
        title,
        message,
        timestamp: now,
      });

      if (now - lastSpokenWarningTimeRef.current > 9000 && onSpeakWarning) {
        lastSpokenWarningTimeRef.current = now;
        onSpeakWarning(spokenText);
      }
    },
    [onSpeakWarning]
  );

  // 1. Tab Switch & Visibility Change Monitoring
  useEffect(() => {
    if (!isActive) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        setTabSwitches((c) => c + 1);
        setAttentionWarnings((w) => w + 1);
        triggerWarning(
          "TAB_SWITCH",
          "Tab Switch Detected",
          "Please return to the interview window. Leaving the interview is not permitted.",
          "Please return to the interview window. Your attention is required.",
          "HIGH"
        );
      }
    };

    const handleWindowBlur = () => {
      if (document.visibilityState === "visible") {
        setAttentionWarnings((w) => w + 1);
        triggerWarning(
          "WINDOW_BLUR",
          "Focus Lost",
          "Interview window lost focus. Please click back into the interview.",
          "Please return to the interview window. Your attention is required.",
          "MEDIUM"
        );
      }
    };

    const handleFullscreenChange = () => {
      const currentlyFullscreen = Boolean(document.fullscreenElement);
      setIsFullscreen(currentlyFullscreen);

      if (requireFullscreen && !currentlyFullscreen && isActive) {
        setFullscreenExits((c) => c + 1);
        setAttentionWarnings((w) => w + 1);
        triggerWarning(
          "FULLSCREEN_EXIT",
          "Fullscreen Mode Exited",
          "Please re-enter fullscreen mode to maintain session integrity.",
          "Please return to fullscreen to continue the interview.",
          "MEDIUM"
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    setIsFullscreen(Boolean(document.fullscreenElement));

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [isActive, requireFullscreen, triggerWarning]);

  // 2. Screen Share Interruption Monitor
  useEffect(() => {
    if (!isActive || !screenStream) return;

    const track = screenStream.getVideoTracks()[0];
    if (!track) return;

    const handleTrackEnded = () => {
      setScreenShareInterruptions((c) => c + 1);
      setAttentionWarnings((w) => w + 1);
      triggerWarning(
        "SCREEN_SHARE_STOPPED",
        "Screen Sharing Stopped",
        "Screen sharing was interrupted. Please restore screen sharing to continue the interview.",
        "Your screen sharing has stopped. Please resume screen sharing to continue the interview.",
        "HIGH"
      );
    };

    track.addEventListener("ended", handleTrackEnded);
    return () => {
      track.removeEventListener("ended", handleTrackEnded);
    };
  }, [isActive, screenStream, triggerWarning]);

  // 3. Camera-based Face & Attention Visual Analyzer
  useEffect(() => {
    if (!webcamStream) return;

    // Ensure the hidden analyzer <video> is attached to DOM & actively playing
    // (Chromium browsers return 0,0,0 black canvas frames for detached/unplayed videos)
    if (!videoElemRef.current) {
      const v = document.createElement("video");
      v.autoplay = true;
      v.muted = true;
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.setAttribute("muted", "");
      v.style.position = "fixed";
      v.style.bottom = "0";
      v.style.right = "0";
      v.style.width = "160px";
      v.style.height = "120px";
      v.style.opacity = "0.001";
      v.style.pointerEvents = "none";
      v.style.zIndex = "-1";
      document.body.appendChild(v);
      videoElemRef.current = v;
    }

    if (!canvasElemRef.current) {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 120;
      canvasElemRef.current = c;
    }

    const video = videoElemRef.current;
    const canvas = canvasElemRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    blankFrameRetriesRef.current = 0;
    video.srcObject = webcamStream;
    const playSafe = () => {
      video.play().catch(() => {});
    };
    video.onloadedmetadata = playSafe;
    playSafe();

    let intervalId: NodeJS.Timeout | null = null;

    interface FaceDetectionResult {
      boundingBox: DOMRectReadOnly;
    }
    interface WindowWithFaceDetector extends Window {
      FaceDetector?: new (options?: { maxDetectedFaces?: number; fastMode?: boolean }) => {
        detect: (image: HTMLVideoElement) => Promise<FaceDetectionResult[]>;
      };
    }

    const winWithFD =
      typeof window !== "undefined" ? (window as unknown as WindowWithFaceDetector) : null;
    let nativeDetector: { detect: (image: HTMLVideoElement) => Promise<FaceDetectionResult[]> } | null =
      null;
    if (winWithFD?.FaceDetector) {
      try {
        nativeDetector = new winWithFD.FaceDetector({ maxDetectedFaces: 4, fastMode: true });
      } catch {
        nativeDetector = null;
      }
    }

    const analyzeFrame = async () => {
      if (!video || !ctx) return;

      if (video.paused && webcamStream.active) {
        playSafe();
      }
      if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }

      try {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        let totalLuminance = 0;
        let maxChannel = 0;
        let sampleCount = 0;
        for (let i = 0; i < data.length; i += 16) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (r > maxChannel) maxChannel = r;
          if (g > maxChannel) maxChannel = g;
          if (b > maxChannel) maxChannel = b;
          totalLuminance += 0.299 * r + 0.587 * g + 0.114 * b;
          sampleCount++;
        }

        // Ignore uninitialized pure-black warm-up frames for the first few ticks
        if (maxChannel === 0 && blankFrameRetriesRef.current < 8) {
          blankFrameRetriesRef.current += 1;
          playSafe();
          return;
        }

        const avgLuminance = sampleCount > 0 ? totalLuminance / sampleCount : 0;
        setCameraBrightness(Math.round(avgLuminance));
        const lightingOk = avgLuminance >= 22;
        setIsLightingAdequate(lightingOk);

        if (!lightingOk) {
          consecutiveLowLightRef.current += 1;
          if (consecutiveLowLightRef.current >= 6 && isActive) {
            setAttentionWarnings((w) => w + 1);
            triggerWarning(
              "CAMERA_TOO_DARK",
              "Camera Lighting Too Low",
              "Your camera appears too dark. Please move to a brighter area.",
              "Your camera appears too dark. Please move to a brighter area so I can clearly see you.",
              "MEDIUM"
            );
            consecutiveLowLightRef.current = 0;
          }
        } else {
          consecutiveLowLightRef.current = 0;
        }

        // Method A: Native Chrome/Edge Shape Detection FaceDetector API (if available)
        if (nativeDetector) {
          try {
            const faces = await nativeDetector.detect(video);
            if (faces.length === 0) {
              consecutiveNoFaceRef.current += 1;
              consecutiveMultiFaceRef.current = 0;
              if (consecutiveNoFaceRef.current >= 2) {
                setIsFaceDetected(false);
              }
              if (consecutiveNoFaceRef.current >= 6 && isActive) {
                setFaceNotDetectedCount((c) => c + 1);
                setAttentionWarnings((w) => w + 1);
                triggerWarning(
                  "FACE_NOT_DETECTED",
                  "Candidate Not Detected",
                  "Please ensure your face is clearly visible in the camera frame.",
                  "I can't see you clearly. Please return to the camera.",
                  "HIGH"
                );
                consecutiveNoFaceRef.current = 0;
              }
            } else if (faces.length > 1) {
              consecutiveMultiFaceRef.current += 1;
              consecutiveNoFaceRef.current = 0;
              setIsFaceDetected(true);
              setIsSinglePerson(false);
              if (consecutiveMultiFaceRef.current >= 4 && isActive) {
                setMultipleFacesCount((c) => c + 1);
                setAttentionWarnings((w) => w + 1);
                triggerWarning(
                  "MULTIPLE_FACES",
                  "Multiple People Detected",
                  "Multiple people detected in frame. Please ensure you are alone for this interview.",
                  "I detected another person in the camera frame. Please make sure you are the only person participating in this interview.",
                  "HIGH"
                );
                consecutiveMultiFaceRef.current = 0;
              }
            } else {
              consecutiveNoFaceRef.current = 0;
              consecutiveMultiFaceRef.current = 0;
              setIsFaceDetected(true);
              setIsSinglePerson(true);

              const faceBox = faces[0].boundingBox;
              const videoWidth = video.videoWidth || 640;
              const faceCenterX = faceBox.x + faceBox.width / 2;
              const relativeOffset = Math.abs(faceCenterX - videoWidth / 2) / (videoWidth / 2);

              if (relativeOffset > 0.48) {
                consecutiveLookAwayRef.current += 1;
                setIsLookingAtScreen(false);
                if (consecutiveLookAwayRef.current >= 6 && isActive) {
                  setAttentionWarnings((w) => w + 1);
                  triggerWarning(
                    "LOOKING_AWAY",
                    "Attention Warning",
                    "Please keep your focus centered on the interview window.",
                    "Please keep your attention on the interview and continue when you are ready.",
                    "MEDIUM"
                  );
                  consecutiveLookAwayRef.current = 0;
                }
              } else {
                consecutiveLookAwayRef.current = 0;
                setIsLookingAtScreen(true);
              }
            }
            return;
          } catch {
            // Fall through to pixel analysis if native FaceDetector throws on platform
            nativeDetector = null;
          }
        }

        // Method B: YCbCr + Cool-Light Skin Chroma & Center Presence Analysis
        let skinPixelCount = 0;
        let centerForegroundCount = 0;
        let centerSamples = 0;
        let sumX = 0;
        let leftSideCount = 0;
        let rightSideCount = 0;
        const midX = canvas.width / 2;
        const midY = canvas.height / 2;

        for (let i = 0; i < data.length; i += 16) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const pixelIndex = i / 4;
          const x = pixelIndex % canvas.width;
          const y = Math.floor(pixelIndex / canvas.width);

          // Convert to YCbCr skin-tone subspace (lighting-invariant across diverse skin tones)
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
          const yLuma = 0.299 * r + 0.587 * g + 0.114 * b;

          const isYCbCrSkin =
            yLuma > 32 && cb >= 75 && cb <= 132 && cr >= 130 && cr <= 178;

          const isRgbSkin =
            r > 45 &&
            g > 30 &&
            b > 18 &&
            r >= g &&
            r > b &&
            r - b >= 8;

          const inCenterRegion =
            Math.abs(x - midX) <= canvas.width * 0.28 &&
            Math.abs(y - midY) <= canvas.height * 0.36;

          if (inCenterRegion) {
            centerSamples++;
            // Detect natural subject contrast vs uniform wall in center frame
            if (Math.abs(yLuma - avgLuminance) >= 16) {
              centerForegroundCount++;
            }
          }

          if (isYCbCrSkin || isRgbSkin) {
            skinPixelCount++;
            sumX += x;
            if (x < midX - 18) leftSideCount++;
            else if (x > midX + 18) rightSideCount++;
          }
        }

        const totalSampled = Math.max(1, data.length / 16);
        const skinRatio = skinPixelCount / totalSampled;
        const centerContrastRatio =
          centerSamples > 0 ? centerForegroundCount / centerSamples : 0;

        // Candidate is present if skin pixels >= 1.2% OR clear center-frame subject contrast with lighting
        const detectedNow =
          skinRatio >= 0.012 || (lightingOk && centerContrastRatio >= 0.18 && skinRatio >= 0.004);

        if (!detectedNow) {
          consecutiveNoFaceRef.current += 1;
          if (consecutiveNoFaceRef.current >= 2) {
            setIsFaceDetected(false);
          }

          if (consecutiveNoFaceRef.current >= 6 && isActive) {
            setFaceNotDetectedCount((c) => c + 1);
            setAttentionWarnings((w) => w + 1);
            triggerWarning(
              "FACE_NOT_DETECTED",
              "Candidate Not Detected",
              "Please ensure you are visible in the camera frame.",
              "I can't see you clearly. Please return to the camera.",
              "HIGH"
            );
            consecutiveNoFaceRef.current = 0;
          }
        } else {
          consecutiveNoFaceRef.current = 0;
          setIsFaceDetected(true);

          if (leftSideCount > totalSampled * 0.16 && rightSideCount > totalSampled * 0.16) {
            consecutiveMultiFaceRef.current += 1;
            setIsSinglePerson(false);
            if (consecutiveMultiFaceRef.current >= 5 && isActive) {
              setMultipleFacesCount((c) => c + 1);
              setAttentionWarnings((w) => w + 1);
              triggerWarning(
                "MULTIPLE_FACES",
                "Multiple People Detected",
                "Multiple people detected in frame. Please ensure you are alone for this interview.",
                "I detected another person in the camera frame. Please make sure you are the only person participating in this interview.",
                "HIGH"
              );
              consecutiveMultiFaceRef.current = 0;
            }
          } else {
            consecutiveMultiFaceRef.current = 0;
            setIsSinglePerson(true);
          }

          const avgX = skinPixelCount > 0 ? sumX / skinPixelCount : midX;
          const offsetRatio = Math.abs(avgX - midX) / midX;

          if (offsetRatio > 0.52) {
            consecutiveLookAwayRef.current += 1;
            setIsLookingAtScreen(false);
            if (consecutiveLookAwayRef.current >= 6 && isActive) {
              setAttentionWarnings((w) => w + 1);
              triggerWarning(
                "LOOKING_AWAY",
                "Attention Warning",
                "Please keep your focus centered on the interview window.",
                "Please keep your attention on the interview and continue when you are ready.",
                "MEDIUM"
              );
              consecutiveLookAwayRef.current = 0;
            }
          } else {
            consecutiveLookAwayRef.current = 0;
            setIsLookingAtScreen(true);
          }
        }
      } catch {
        // Non-blocking catch on canvas read errors
      }
    };

    // Run an initial fast check plus regular 650ms polling
    const initialTimeout = setTimeout(analyzeFrame, 300);
    intervalId = setInterval(analyzeFrame, 650);

    return () => {
      clearTimeout(initialTimeout);
      if (intervalId) clearInterval(intervalId);
    };
  }, [isActive, webcamStream, triggerWarning]);

  // Clean up hidden analyzer DOM element on unmount
  useEffect(() => {
    return () => {
      if (videoElemRef.current && videoElemRef.current.parentNode) {
        videoElemRef.current.parentNode.removeChild(videoElemRef.current);
        videoElemRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!activeWarning) return;
    const timer = setTimeout(() => {
      setActiveWarning(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [activeWarning]);

  const getIntegrityReport = useCallback((): IntegrityReport => {
    const totalViolations =
      tabSwitches +
      fullscreenExits +
      faceNotDetectedCount +
      multipleFacesCount +
      screenShareInterruptions;

    const integrityStatus =
      totalViolations > MAX_ATTENTION_VIOLATIONS ? "REVIEW_RECOMMENDED" : "VERIFIED";

    return {
      tabSwitches,
      fullscreenExits,
      faceNotDetectedCount,
      multipleFacesCount,
      attentionWarnings,
      screenShareInterruptions,
      integrityStatus,
      events,
    };
  }, [
    tabSwitches,
    fullscreenExits,
    faceNotDetectedCount,
    multipleFacesCount,
    attentionWarnings,
    screenShareInterruptions,
    events,
  ]);

  const clearActiveWarning = () => setActiveWarning(null);

  return {
    tabSwitches,
    fullscreenExits,
    faceNotDetectedCount,
    multipleFacesCount,
    attentionWarnings,
    screenShareInterruptions,
    activeWarning,
    events,
    isFaceDetected,
    isSinglePerson,
    isLookingAtScreen,
    isFullscreen,
    cameraBrightness,
    isLightingAdequate,
    getIntegrityReport,
    clearActiveWarning,
  };
}
