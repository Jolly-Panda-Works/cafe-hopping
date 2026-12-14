package com.jollypanda.cafe_hopping;

import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import ir.tapsell.mediation.Tapsell;
import ir.tapsell.mediation.ad.AdStateListener;
import ir.tapsell.mediation.ad.request.RequestResultListener;
import ir.tapsell.mediation.ad.show.AdShowCompletionState;

@CapacitorPlugin(name = "CafeRewardedAds")
public class RewardedAds extends Plugin {
    static void register(MainActivity activity) {
        activity.registerPlugin(RewardedAds.class);
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private PluginCall pending;
    private boolean destroyed;
    private final Runnable timeout = () -> {
        if (pending != null) finish(pending, false);
    };

    @PluginMethod
    public void show(PluginCall call) {
        main.post(() -> {
            if (destroyed || pending != null) {
                call.reject("Video unavailable");
                return;
            }
            pending = call;
            main.postDelayed(timeout, 20000);
            try {
                Tapsell.requestRewardedAd(getContext().getString(R.string.tapsell_rewarded_zone),
                    new RequestResultListener() {
                        @Override public void onSuccess(String id) {
                            main.post(() -> present(call, id));
                        }
                        @Override public void onFailure(String message) {
                            main.post(() -> finish(call, false));
                        }
                    });
            } catch (RuntimeException error) {
                finish(call, false);
            }
        });
    }

    private void present(PluginCall call, String id) {
        if (pending != call) return;
        main.removeCallbacks(timeout);
        if (!getActivity().hasWindowFocus() || getActivity().isFinishing()) {
            finish(call, false);
            return;
        }
        try {
            Tapsell.showRewardedAd(id, getActivity(), new AdStateListener.Rewarded() {
                private volatile boolean earned;

                @Override public void onRewarded() { earned = true; }
                @Override public void onAdImpression() {}
                @Override public void onAdClicked() {}
                @Override public void onAdClosed(AdShowCompletionState state) {
                    main.post(() -> finish(call, earned));
                }
                @Override public void onAdFailed(String message) {
                    main.post(() -> finish(call, false));
                }
            });
        } catch (RuntimeException error) {
            finish(call, false);
        }
    }

    private void finish(PluginCall call, boolean earned) {
        if (pending != call) return;
        main.removeCallbacks(timeout);
        pending = null;
        JSObject result = new JSObject();
        result.put("earned", earned);
        call.resolve(result);
    }

    @Override protected void handleOnDestroy() {
        destroyed = true;
        if (pending != null) finish(pending, false);
        super.handleOnDestroy();
    }
}
