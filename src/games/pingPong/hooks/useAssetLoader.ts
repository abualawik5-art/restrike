import { useState, useEffect, useRef } from 'react';
import { warmupCamera } from '../../../utils/cameraWarmup';
import { TRANSLATIONS, Language } from '../../../utils/translations';
import arenaBgUrl from '../../../assets/images/ping_pong_arena_1789911991558.jpg';

export const useAssetLoader = (language: Language) => {
  const [isImageLoaded, setIsImageLoaded] = useState<boolean>(false);
  const isImageLoadedRef = useRef<boolean>(false);
  const arenaBgImageRef = useRef<HTMLImageElement | null>(null);
  const [loadingProgress, setLoadingProgress] = useState<number>(15);
  const t = TRANSLATIONS[language];
  const [loadingStage, setLoadingStage] = useState<string>(t.loadingStage1 || 'Inflating 3D ping pong balls... 🏓');

  useEffect(() => {
    warmupCamera();
    let isMounted = true;
    let progressTimer: NodeJS.Timeout;

    progressTimer = setInterval(() => {
      setLoadingProgress((prev) => {
        const next = prev < 88 ? prev + Math.floor(Math.random() * 12 + 6) : prev;
        if (next < 35) setLoadingStage(t.loadingStage2);
        else if (next < 70) setLoadingStage(t.loadingStage3);
        else if (next < 95) setLoadingStage(t.loadingStage4);
        return next;
      });
    }, 60);

    const img = new Image();
    img.src = arenaBgUrl;

    const finalizeLoad = async () => {
      if (img.decode) {
        try {
          await img.decode();
        } catch {
          // Non-fatal decode fallback
        }
      }

      if (!isMounted) return;

      arenaBgImageRef.current = img;
      setLoadingProgress(100);
      setLoadingStage(t.pitchReady);

      setTimeout(() => {
        if (isMounted) {
          setIsImageLoaded(true);
          isImageLoadedRef.current = true;
        }
      }, 180);
    };

    if (img.complete && img.naturalWidth !== 0) {
      finalizeLoad();
    } else {
      img.onload = () => {
        finalizeLoad();
      };
      img.onerror = () => {
        if (!isMounted) return;
        setLoadingStage("Ready to Play! 🏓");
        setLoadingProgress(100);
        setTimeout(() => {
          if (isMounted) {
            setIsImageLoaded(true);
            isImageLoadedRef.current = true;
          }
        }, 180);
      };
    }

    return () => {
      isMounted = false;
      clearInterval(progressTimer);
    };
  }, [t]);

  return {
    isImageLoaded,
    isImageLoadedRef,
    arenaBgImageRef,
    loadingProgress,
    loadingStage
  };
};
