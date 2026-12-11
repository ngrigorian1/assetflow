/** Demo mode (EXPO_PUBLIC_DEMO=1 in .env): the app, plus buttons that skip the waiting. */
export const isDemo = () => process.env.EXPO_PUBLIC_DEMO === '1';
