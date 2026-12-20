import { configureStore } from '@reduxjs/toolkit';
import { deynbookApi } from '../services/api';

export const store = configureStore({
  reducer: {
    [deynbookApi.reducerPath]: deynbookApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(deynbookApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
