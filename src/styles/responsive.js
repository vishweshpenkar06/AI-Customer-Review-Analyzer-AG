// Responsive CSS utilities — inject via index.html or component

export const responsiveStyles = `
  /* Mobile breakpoints */
  @media (max-width: 767px) {
    .page-container {
      padding: 16px !important;
    }
    
    .page-content {
      padding: 16px !important;
    }
    
    .stats-grid {
      grid-template-columns: 1fr 1fr !important;
    }
    
    .card {
      padding: 16px !important;
    }
    
    h1 {
      font-size: 1.2rem !important;
    }
    
    h2 {
      font-size: 1rem !important;
    }
    
    .btn {
      padding: 10px 16px !important;
      font-size: 0.85rem !important;
    }
    
    .form-input, .form-select {
      padding: 10px 12px !important;
      font-size: 0.9rem !important;
    }
    
    /* Charts */
    .recharts-responsive-container {
      min-height: 200px !important;
    }
    
    /* Bento grid: single column on mobile */
    .bento-grid {
      display: flex !important;
      flex-direction: column !important;
      gap: 16px !important;
    }
    .bento-grid > * {
      grid-column: span 12 !important;
    }
    
    /* Tables */
    table {
      font-size: 0.8rem !important;
    }
    
    th, td {
      padding: 8px !important;
    }
  }
  
  /* Tablet */
  @media (min-width: 768px) and (max-width: 1023px) {
    .stats-grid {
      grid-template-columns: repeat(2, 1fr) !important;
    }
  }
  
  /* Desktop */
  @media (min-width: 1024px) {
    .stats-grid {
      grid-template-columns: repeat(4, 1fr) !important;
    }
  }
  
  /* Touch-friendly */
  @media (hover: none) and (pointer: coarse) {
    .btn {
      min-height: 44px !important;
    }
    
    .nav-link {
      min-height: 44px !important;
    }
    
    .form-input, .form-select {
      min-height: 44px !important;
    }
  }
  
  /* Safe area for notch devices */
  @supports (padding: env(safe-area-inset-top)) {
    body {
      padding-top: env(safe-area-inset-top);
      padding-bottom: env(safe-area-inset-bottom);
    }
  }
  
  /* Dark mode support */
  @media (prefers-color-scheme: dark) {
    :root {
      --bg-primary: #0f172a;
      --bg-secondary: #1e293b;
      --text-primary: #f1f5f9;
      --text-secondary: #94a3b8;
      --border: #334155;
    }
  }
  
  /* Manual dark theme via data-theme attribute */
  [data-theme="dark"] {
    --paper: #0f172a;
    --paper-raised: #1e293b;
    --paper-sunken: #1a2235;
    --paper-dim: #151d2e;
    --bg-secondary: #1e293b;
    --text: #f1f5f9;
    --text-secondary: #94a3b8;
    --text-tertiary: #64748b;
    --border: #334155;
    --border-strong: #475569;
    --teal-light: #134e4a;
    --teal-bg: rgba(13, 148, 136, 0.15);
    --amber-light: #451a03;
    --amber-bg: rgba(217, 119, 6, 0.15);
    --rose-light: #4c0519;
    --rose-bg: rgba(225, 29, 72, 0.15);
    color-scheme: dark;
  }
  [data-theme="dark"] body {
    background: #0f172a;
    color: #f1f5f9;
  }
  [data-theme="dark"] .glass-panel {
    background: rgba(30, 41, 59, 0.7);
    border-color: #334155;
  }
  [data-theme="dark"] .card,
  [data-theme="dark"] .form-input,
  [data-theme="dark"] .form-select,
  [data-theme="dark"] .form-textarea {
    background: #1e293b;
    border-color: #334155;
    color: #f1f5f9;
  }
  [data-theme="dark"] header {
    background: #0f172a;
    border-color: #334155;
  }
  [data-theme="dark"] .sidebar {
    background: #0f172a;
    border-color: #334155;
  }
  [data-theme="dark"] .badge-positive,
  [data-theme="dark"] .badge-success { background: #134e4a; color: #5eead4; border-color: rgba(13,148,136,0.3); }
  [data-theme="dark"] .badge-neutral,
  [data-theme="dark"] .badge-warning { background: #451a03; color: #fbbf24; border-color: rgba(217,119,6,0.3); }
  [data-theme="dark"] .badge-negative,
  [data-theme="dark"] .badge-danger  { background: #4c0519; color: #fb7185; border-color: rgba(225,29,72,0.3); }
  [data-theme="dark"] .badge-ghost   { background: #1e293b; color: #64748b; border-color: #334155; }
  [data-theme="dark"] .pill { background: #1e293b; border-color: #334155; color: #94a3b8; }
  [data-theme="dark"] .pill:hover,
  [data-theme="dark"] .pill.active { background: #134e4a; color: #5eead4; border-color: #0d9488; }
  [data-theme="dark"] .alert-success { background: #134e4a; color: #5eead4; border-color: rgba(13,148,136,0.3); }
  [data-theme="dark"] .alert-warning { background: #451a03; color: #fbbf24; border-color: rgba(217,119,6,0.3); }
  [data-theme="dark"] .alert-danger  { background: #4c0519; color: #fb7185; border-color: rgba(225,29,72,0.3); }
  [data-theme="dark"] .spinner { border-color: #334155; border-top-color: #0d9488; }
  
  /* Print styles */
  @media print {
    .no-print {
      display: none !important;
    }
    
    body {
      background: white !important;
    }
    
    .sidebar {
      display: none !important;
    }
  }
  
  /* Reduced motion */
  @media (prefers-reduced-motion: reduce) {
    * {
      animation-duration: 0.01ms !important;
      transition-duration: 0.01ms !important;
    }
  }
  
  /* High contrast */
  @media (prefers-contrast: high) {
    .btn {
      border-width: 2px !important;
    }
    
    .card {
      border-width: 2px !important;
    }
  }
`;

// Inject styles
export function injectResponsiveStyles() {
  if (typeof document !== 'undefined') {
    const existing = document.getElementById('responsive-styles');
    if (!existing) {
      const style = document.createElement('style');
      style.id = 'responsive-styles';
      style.textContent = responsiveStyles;
      document.head.appendChild(style);
    }
  }
}
