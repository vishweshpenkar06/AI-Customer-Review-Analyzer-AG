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
