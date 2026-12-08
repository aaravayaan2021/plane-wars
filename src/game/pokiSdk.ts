declare global {
  interface Window {
    PokiSDK?: {
      init: () => Promise<void>;
      gameLoadingFinished: () => void;
      commercialBreak: (callback?: () => void) => Promise<void>;
      rewardedBreak: (rewardCallback: (success: boolean) => void) => void;
      gameInteractive: () => void;
      rateGame: () => void;
      shareable: () => void;
    };
  }
}

export const PokiSdkHelper = {
  isInitialized: false,

  async init(): Promise<void> {
    if (this.isInitialized) return;
    try {
      if (window.PokiSDK) {
        await window.PokiSDK.init();
        window.PokiSDK.gameLoadingFinished();
        this.isInitialized = true;
        console.log("Poki SDK initialized successfully.");
      } else {
        console.warn("PokiSDK not found. Running in standalone/offline mode.");
      }
    } catch (e) {
      console.warn("PokiSDK init failed:", e);
    }
  },

  gameLoadingFinished() {
    if (window.PokiSDK) {
      try {
        window.PokiSDK.gameLoadingFinished();
      } catch (e) {
        console.error(e);
      }
    }
  },

  commercialBreak(onAdFinished: () => void) {
    if (window.PokiSDK) {
      window.PokiSDK.commercialBreak()
        .then(() => {
          onAdFinished();
        })
        .catch(() => {
          onAdFinished();
        });
    } else {
      onAdFinished();
    }
  },

  rewardedBreak(onRewarded: (success: boolean) => void) {
    if (window.PokiSDK) {
      window.PokiSDK.rewardedBreak((success) => {
        onRewarded(success);
      });
    } else {
      onRewarded(true);
    }
  }
};
