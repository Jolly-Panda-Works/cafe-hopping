package com.jollypanda.cafe_hopping;

final class Store {
    static void register(MainActivity activity) {
        activity.registerPlugin(BazaarBilling.class);
        activity.registerPlugin(BazaarStore.class);
        RewardedAds.register(activity);
    }
}
