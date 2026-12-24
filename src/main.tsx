import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/vazirmatn/800.css';
import './styles.css';
import App from './App';
import { setAssetResolver } from 'fa-tts';
import { localRuntimeAsset } from './lib/modelAssets';

/**
 * هستهٔ ONNX و فونمایزرِ مدل از CDN می‌آمدند (cdnjs و jsdelivr). اگر شبکه
 * ببنددشان، مدل دانلود می‌شود ولی هیچ جمله‌ای ساخته نمی‌شود — «فایل‌ها هستند
 * ولی خواندن کار نمی‌کند». این‌جا همان نشانی‌ها به نسخهٔ کنارِ برنامه نگاشت
 * می‌شوند (۲٫۱٫۳۲).
 */
setAssetResolver((url) => localRuntimeAsset(url, import.meta.env.BASE_URL));

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
