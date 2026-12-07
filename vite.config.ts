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
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter(
          (dep) =>
            !dep.includes('ProjectDocsDrawer') &&
            !dep.includes('workbench-deep') &&
            !dep.includes('postprocessing') &&
            !dep.includes('three-postprocessing'),
        );
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (
            norm.includes('vite/preload-helper') ||
            norm.includes('node_modules/react/') ||
            norm.includes('node_modules/react-dom/') ||
            norm.includes('node_modules/scheduler/') ||
            norm.includes('/src/components/Icons')
          ) {
            return 'react';
          }
          if (
            norm.includes('node_modules/three/examples/jsm/postprocessing/') ||
            norm.includes('node_modules/three/examples/jsm/shaders/')
          ) {
            return 'three-postprocessing';
          }
          if (norm.includes('node_modules/three/')) {
            return 'three';
          }
          if (
            norm.includes('/src/graphics/') ||
            norm.includes('/src/engines/medspaActivityDirector') ||
            norm.includes('/src/engines/medspaAudioFoley') ||
            norm.includes('/src/engines/medspaGuidedTour')
          ) {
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
            norm.includes('/src/components/VietQrDepositCard') ||
            norm.includes('/src/engines/clinicCapacityEngine') ||
            norm.includes('/src/engines/diagnosticEngine') ||
            norm.includes('/src/engines/uvProtectionEngine')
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
