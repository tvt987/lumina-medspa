import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('node_modules/three/')) {
            return 'three';
          }
          if (
            norm.includes('node_modules/react/') ||
            norm.includes('node_modules/react-dom/') ||
            norm.includes('node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (norm.includes('/src/graphics/')) {
            return 'graphics-aaa';
          }
          if (
            norm.includes('/src/components/ClinicalBelowFoldSuite') ||
            norm.includes('/src/components/TreatmentCatalog') ||
            norm.includes('/src/components/TreatmentRoadmapStudio') ||
            norm.includes('/src/components/UvProtectionLab') ||
            norm.includes('/src/components/BeforeAfterComparator') ||
            norm.includes('/src/components/DiagnosticQuiz') ||
            norm.includes('/src/components/TreatmentBundleEstimator') ||
            norm.includes('/src/components/BookingSection') ||
            norm.includes('/src/components/PatientVaultSection') ||
            norm.includes('/src/components/TechnologyAndReviews') ||
            norm.includes('/src/components/PrintableClinicalPlan') ||
            norm.includes('/src/components/VietQrDepositCard')
          ) {
            return 'workbench-deep';
          }
          if (norm.includes('/src/engines/')) {
            return 'engines';
          }
          return undefined;
        },
      },
    },
  },
});
