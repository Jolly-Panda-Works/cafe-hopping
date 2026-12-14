package com.jollypanda.cafe_hopping;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.farsitel.bazaar.core.BazaarSignIn;
import com.farsitel.bazaar.core.model.BazaarSignInOptions;
import com.farsitel.bazaar.core.model.SignInOption;
import com.farsitel.bazaar.updater.BazaarUpdater;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "BazaarStore")
public class BazaarStore extends Plugin {
    private static final String STORE = "com.farsitel.bazaar";
    private static final String AUTHOR = "jollypanda_studio";

    private void run(PluginCall call, Runnable action) {
        getActivity().runOnUiThread(() -> {
            try { action.run(); }
            catch (RuntimeException error) { call.reject("Bazaar unavailable"); }
        });
    }

    private void account(PluginCall call, boolean signedIn) {
        JSObject result = new JSObject();
        result.put("signedIn", signedIn);
        call.resolve(result);
    }

    @PluginMethod
    public void version(PluginCall call) {
        try {
            JSObject result = new JSObject();
            result.put("name", getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0).versionName);
            call.resolve(result);
        } catch (android.content.pm.PackageManager.NameNotFoundException e) {
            call.reject("Version unavailable");
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        run(call, () -> BazaarSignIn.getLastSignedInAccount(getActivity(), getActivity(),
            response -> account(call, response != null && response.getData() != null)));
    }

    @PluginMethod
    public void login(PluginCall call) {
        run(call, () -> {
            BazaarSignInOptions options = new BazaarSignInOptions.Builder(SignInOption.DEFAULT_SIGN_IN).build();
            Intent intent = BazaarSignIn.getClient(getActivity(), options).getSignInIntent();
            if (intent.resolveActivity(getContext().getPackageManager()) == null) {
                call.reject("Bazaar login unavailable");
                return;
            }
            startActivityForResult(call, intent, "loginResult");
        });
    }

    @ActivityCallback
    private void loginResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        try {
            account(call, result.getResultCode() == Activity.RESULT_OK &&
                BazaarSignIn.getSignedInAccountFromIntent(result.getData()) != null);
        } catch (Exception malformedResult) {
            call.reject("Invalid Bazaar login result");
        }
    }

    @PluginMethod
    public void checkUpdate(PluginCall call) {
        run(call, () -> BazaarUpdater.getNewVersionState(getActivity(), result -> {
            JSObject data = new JSObject();
            data.put("state", result.getState().name());
            call.resolve(data);
        }));
    }

    @PluginMethod
    public void open(PluginCall call) {
        run(call, () -> {
            String details = "bazaar://details?id=" + getContext().getPackageName();
            switch (call.getString("action", "")) {
                case "contact":
                    getActivity().startActivity(new Intent(Intent.ACTION_SENDTO,
                        Uri.parse("mailto:contact@useffarahmand.com?subject=Cafe%20Hopping")));
                    break;
                case "review":
                    start(Intent.ACTION_EDIT, details);
                    break;
                case "games":
                    start(Intent.ACTION_VIEW, "bazaar://collection?slug=by_author&aid=" + Uri.encode(AUTHOR));
                    break;
                case "update":
                    BazaarUpdater.updateApplication(getActivity());
                    break;
                case "install":
                    BazaarUpdater.installDownloadedUpdate(getActivity());
                    break;
                case "details":
                    start(Intent.ACTION_VIEW, details);
                    break;
                default:
                    call.reject("Unknown Bazaar action");
                    return;
            }
            call.resolve();
        });
    }

    private void start(String action, String uri) {
        getActivity().startActivity(new Intent(action, Uri.parse(uri)).setPackage(STORE));
    }
}
