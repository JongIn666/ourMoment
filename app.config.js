const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = ({ config }) => {
  const pushNotificationsEnabled = process.env.EXPO_PUBLIC_ENABLE_PUSH_NOTIFICATIONS === 'true';
  const googleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  const plugins = (config.plugins ?? []).map((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    if (name !== 'expo-notifications') return plugin;
    const options = Array.isArray(plugin) ? plugin[1] : {};
    return [name, { ...options, enableRemoteNotifications: pushNotificationsEnabled }];
  });
  if (googleMapsApiKey) {
    plugins.push(['react-native-maps', { androidGoogleMapsApiKey: googleMapsApiKey }]);
  }
  const configured = {
    ...config,
    extra: { ...config.extra, pushNotificationsEnabled },
    plugins,
  };

  return withEntitlementsPlist(configured, (result) => {
    if (!pushNotificationsEnabled) delete result.modResults['aps-environment'];
    return result;
  });
};
