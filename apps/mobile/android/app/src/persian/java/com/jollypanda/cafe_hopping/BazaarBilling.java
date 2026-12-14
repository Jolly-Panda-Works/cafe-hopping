package com.jollypanda.cafe_hopping;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import ir.cafebazaar.poolakey.Connection;
import ir.cafebazaar.poolakey.ConnectionState;
import ir.cafebazaar.poolakey.Payment;
import ir.cafebazaar.poolakey.config.PaymentConfiguration;
import ir.cafebazaar.poolakey.config.SecurityCheck;
import ir.cafebazaar.poolakey.entity.PurchaseInfo;
import ir.cafebazaar.poolakey.entity.PurchaseState;
import ir.cafebazaar.poolakey.request.PurchaseRequest;
import java.util.Arrays;
import java.util.List;
import java.util.HashSet;
import java.util.Set;
import kotlin.Unit;
import org.json.JSONArray;

@CapacitorPlugin(name = "BazaarBilling")
public class BazaarBilling extends Plugin {
    private static final String PUBLIC_KEY = "MIHNMA0GCSqGSIb3DQEBAQUAA4G7ADCBtwKBrwCQJMgPhJvQmn1GXDtQrXu/hoCyKvQOCui+HH9jIu59GByL6NkVW65me+mvsCNsuMGxbkDCFIs83tD6H0sbKzEl2NfAsr4sMYfVKGcNF1FLNmdtMGlrCCSmNb0rAVW61R2mTZebWSFpllle+dYAv37n5pFRtwweu4lEQC3xNE05QCye5mEgaKiw4Ik8WRonC6uRliDWQ8Z7aRoTFNQMZzEmy1Rj2kNgfwcIWTSM0+ECAwEAAQ==";
    private static final List<String> PRODUCTS = Arrays.asList(
        "coins_500", "coins_1200", "coins_3000", "coins_7000");
    private final Set<String> verified = new HashSet<>();
    private Payment payment;
    private Connection connection;

    // Poolakey validates signatures on both new purchases and inventory queries.
    private void connected(PluginCall call, Runnable action) {
        getActivity().runOnUiThread(() -> {
            try {
                if (connection != null && connection.getState() instanceof ConnectionState.Connected) {
                    action.run();
                    return;
                }
                if (connection != null) connection.disconnect();
                payment = new Payment(getContext(), new PaymentConfiguration(
                    new SecurityCheck.Enable(PUBLIC_KEY), false));
                connection = payment.connect(cb -> {
                    cb.connectionSucceed(() -> {
                        try { action.run(); } catch (RuntimeException e) { call.reject("Billing failed"); }
                        return Unit.INSTANCE;
                    });
                    cb.connectionFailed(error -> { call.reject("Bazaar unavailable"); return Unit.INSTANCE; });
                    return Unit.INSTANCE;
                });
            } catch (RuntimeException e) { call.reject("Bazaar unavailable"); }
        });
    }

    private boolean valid(PurchaseInfo info) {
        return info.getPurchaseState() == PurchaseState.PURCHASED
            && getContext().getPackageName().equals(info.getPackageName())
            && PRODUCTS.contains(info.getProductId()) && !info.getPurchaseToken().isEmpty();
    }

    private JSObject receipt(PurchaseInfo info) {
        verified.add(info.getPurchaseToken());
        JSObject row = new JSObject();
        row.put("id", info.getProductId());
        row.put("token", info.getPurchaseToken());
        return row;
    }

    @PluginMethod
    public void prices(PluginCall call) {
        connected(call, () -> payment.getInAppSkuDetails(PRODUCTS, cb -> {
            cb.getSkuDetailsSucceed(list -> {
                JSObject prices = new JSObject();
                list.forEach(item -> {
                    if (PRODUCTS.contains(item.getSku())) prices.put(item.getSku(), item.getPrice());
                });
                call.resolve(prices);
                return Unit.INSTANCE;
            });
            cb.getSkuDetailsFailed(error -> { call.reject("Prices unavailable"); return Unit.INSTANCE; });
            return Unit.INSTANCE;
        }));
    }

    @PluginMethod
    public void pending(PluginCall call) {
        connected(call, () -> payment.getPurchasedProducts(cb -> {
            cb.querySucceed(list -> {
                JSONArray rows = new JSONArray();
                for (PurchaseInfo info : list) if (valid(info)) rows.put(receipt(info));
                JSObject result = new JSObject();
                result.put("receipts", rows);
                call.resolve(result);
                return Unit.INSTANCE;
            });
            cb.queryFailed(error -> { call.reject("Inventory unavailable"); return Unit.INSTANCE; });
            return Unit.INSTANCE;
        }));
    }

    @PluginMethod
    public void buy(PluginCall call) {
        String id = call.getString("id");
        if (!PRODUCTS.contains(id)) { call.reject("Unknown SKU"); return; }
        connected(call, () -> payment.purchaseProduct(getActivity().getActivityResultRegistry(),
            new PurchaseRequest(id, null, null), cb -> {
                cb.purchaseSucceed(info -> {
                    if (valid(info) && id.equals(info.getProductId())) call.resolve(receipt(info));
                    else call.reject("Invalid purchase");
                    return Unit.INSTANCE;
                });
                cb.purchaseCanceled(() -> { call.resolve(); return Unit.INSTANCE; });
                cb.purchaseFailed(error -> { call.reject("Purchase failed"); return Unit.INSTANCE; });
                cb.failedToBeginFlow(error -> { call.reject("Cannot start payment"); return Unit.INSTANCE; });
                return Unit.INSTANCE;
            }));
    }

    @PluginMethod
    public void consume(PluginCall call) {
        String token = call.getString("token");
        if (!verified.contains(token)) { call.reject("Unverified token"); return; }
        connected(call, () -> payment.consumeProduct(token, cb -> {
            cb.consumeSucceed(() -> { verified.remove(token); call.resolve(); return Unit.INSTANCE; });
            cb.consumeFailed(error -> { call.reject("Consumption pending"); return Unit.INSTANCE; });
            return Unit.INSTANCE;
        }));
    }

    @Override
    protected void handleOnDestroy() {
        if (connection != null) connection.disconnect();
        super.handleOnDestroy();
    }
}
