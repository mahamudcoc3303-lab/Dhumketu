/* ==========================================================================
 * My Library — Client Application (app.js)
 * Plain ES2020+ JavaScript — Zero build step, offline-first PWA & Capacitor ready
 * ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
   * 1. Constants & LocalStorage Keys
   * ------------------------------------------------------------------------ */
  const DEFAULT_API_URL =
    'https://script.google.com/macros/s/AKfycbyaWBJZY-_NtvxdAug_UrB3OhJmyddTFJhPMBMOKZdn5SGZc_F5mpI7bmQt2BC9xk1o/exec';

  const LS_KEYS = {
    TOKEN: 'libToken',
    FAVS: 'libFavs',
    THEME: 'libTheme',
    VIEW: 'libView',
    LANG: 'libLang',
    API_URL: 'libApiUrl',
    LAST_SYNC: 'libLastSync',
    CLOCK_LOCAL: 'libClockVisible',
    ITEM_LOGOS: 'libItemLogos',
    FOLDER_LOGOS: 'libFolderLogos'
  };

  const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB client-side upload limit
  const PDFJS_WORKER_SRC =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  /* ------------------------------------------------------------------------
   * 2. Internationalization Dictionary (Bangla Default + English)
   * ------------------------------------------------------------------------ */
  const I18N = {
    bn: {
      appDefaultName: 'My Library',
      home: 'হোম',
      favorites: 'ফেভারিট',
      offline: 'অফলাইন',
      exams: 'পরীক্ষা',
      createExam: 'AI MCQ পরীক্ষা তৈরি',
      createExamFolder: 'পরীক্ষার ফোল্ডার তৈরি',
      createSpecialExam: 'স্পেশাল / র‍্যান্ডম এক্সাম',
      simulations: 'সিমুলেশন',
      createSimulation: 'HTML সিমুলেশন যোগ',
      createSimulationFolder: 'সিমুলেশন ফোল্ডার',
      homeSimFolder: 'হোম সিমুলেশন ফোল্ডার (আলাদা শিট)',
      homeSimFolders: 'সিমুলেশন ফোল্ডার (আলাদা শিট)',
      simFolderTag: 'সিমুলেশন শিট',
      confirmDeleteHomeSimFolder: 'এই সিমুলেশন ফোল্ডার লিংকটি হোম থেকে মুছে ফেলবেন? (আলাদা Google Sheet-এর ডেটা নিরাপদ থাকবে।)',
      homeScriptFolder: 'আলাদা স্ক্রিপ্ট ফোল্ডার (Exam/PDF/Image/File)',
      homeScriptFolders: 'আলাদা স্ক্রিপ্ট ফোল্ডারসমূহ',
      homeExamFolder: 'Exam ফোল্ডার (আলাদা শিট)',
      homePdfFolder: 'PDF ফোল্ডার (আলাদা শিট)',
      homeImageFolder: 'Image ফোল্ডার (আলাদা শিট)',
      homeVideoFolder: 'Video ফোল্ডার (আলাদা শিট)',
      homeFileFolder: 'File ফোল্ডার (আলাদা শিট)',
      examFolderTag: 'Exam শিট',
      pdfFolderTag: 'PDF শিট',
      imageFolderTag: 'Image শিট',
      videoFolderTag: 'Video শিট',
      fileFolderTag: 'File শিট',
      confirmDeleteHomeScriptFolder: 'এই ফোল্ডার লিংকটি হোম থেকে মুছে ফেলবেন? (আলাদা Google Sheet ও Drive-এর ডেটা নিরাপদ থাকবে।)',
      appsScriptCodesTool: 'Apps Script কোডসমূহ (Simulation / Exam / File)',
      profile: 'প্রোফাইল',
      folder: 'ফোল্ডার',
      folders: 'ফোল্ডারসমূহ',
      file: 'ফাইল',
      files: 'ফাইল ও লিংক',
      notices: 'নোটিস',
      settings: 'সেটিংস',
      login: 'লগইন',
      logout: 'লগআউট',
      download: 'ডাউনলোড',
      share: 'শেয়ার',
      pin: 'পিন',
      unpin: 'আনপিন',
      delete: 'মুছুন',
      rename: 'নাম পরিবর্তন',
      move: 'ফোল্ডার পরিবর্তন',
      edit: 'সম্পাদনা',
      open: 'খুলুন',
      saveOffline: 'অফলাইন সেভ',
      savedOffline: 'অফলাইন সেভড',
      removeOffline: 'অফলাইন মুছুন',
      retry: 'আবার চেষ্টা করুন',
      cancel: 'বাতিল',
      save: 'সংরক্ষণ করুন',
      close: 'বন্ধ করুন',
      refresh: 'রিফ্রেশ',
      searchPlaceholder: 'সব ফোল্ডারে খুঁজুন...',
      searchResultsFor: 'অনুসন্ধানের ফলাফল:',
      clearSearch: 'ফিরে যান',
      sortName: 'নাম (A–Z)',
      sortNewest: 'নতুন আগে',
      sortType: 'ধরন অনুযায়ী',
      offlineBanner: 'অফলাইন মোড — সংরক্ষিত ডেটা দেখানো হচ্ছে',
      favsSubtitle: 'এই ডিভাইসে তারকাচিহ্নিত আইটেমসমূহ',
      offlineSubtitle: 'ইন্টারনেট ছাড়াই পড়ার জন্য সংরক্ষিত ফাইল',
      storageTitle: 'ডিভাইস স্টোরেজ',
      storageUnavailable: 'স্টোরেজ তথ্য এই ব্রাউজারে পাওয়া যায়নি',
      emptyFolderTitle: 'এই ফোল্ডারটি খালি',
      emptyFolderDesc: 'এখানে এখনো কোনো ফোল্ডার বা ফাইল যোগ করা হয়নি।',
      emptySearchTitle: 'কিছু পাওয়া যায়নি',
      emptySearchDesc: 'অন্য কোনো শব্দ দিয়ে খুঁজে দেখুন।',
      emptyFavsTitle: 'কোনো ফেভারিট নেই',
      emptyFavsDesc: 'যেকোনো ফাইলের তারকা আইকনে ট্যাপ করে এখানে সংরক্ষণ করুন।',
      emptyOfflineTitle: 'কোনো অফলাইন ফাইল নেই',
      emptyOfflineDesc: 'ফাইলের ডাউনলোড/অফলাইন আইকনে ট্যাপ করে অফলাইনে সংরক্ষণ করুন।',
      errorLoadTitle: 'তথ্য লোড করা যায়নি',
      errorLoadDesc: 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
      adminLoginTitle: 'অ্যাডমিন লগইন',
      adminLoginDesc: 'ফোল্ডার, ফাইল, নোটিস এবং সেটিংস পরিচালনা করতে লগইন করুন।',
      guestBrowseNote: 'অতিথি হিসেবে আপনি সব ফাইল দেখতে, পড়তে, ডাউনলোড এবং অফলাইনে সেভ করতে পারবেন।',
      phone: 'ফোন নম্বর',
      password: 'পাসওয়ার্ড',
      oldPassword: 'পুরনো পাসওয়ার্ড',
      newPassword: 'নতুন পাসওয়ার্ড (ঐচ্ছিক)',
      name: 'নাম',
      title: 'শিরোনাম',
      url: 'লিংক (URL)',
      preferences: 'পছন্দসমূহ',
      language: 'ভাষা',
      theme: 'থিম',
      themeAuto: 'সিস্টেম',
      themeLight: 'লাইট',
      themeDark: 'ডার্ক',
      viewMode: 'ভিউ মোড',
      gridView: 'গ্রিড',
      listView: 'লিস্ট',
      clockToggle: 'ডিজিটাল ঘড়ি',
      showClock: 'দেখান',
      hideClock: 'লুকান',
      adminTools: 'অ্যাডমিন টুলস',
      manageNotices: 'নোটিস পরিচালনা',
      appSettings: 'অ্যাপ সেটিংস',
      manageUsers: 'ইউজার পরিচালনা',
      editProfile: 'প্রোফাইল সম্পাদনা',
      changePassword: 'পাসওয়ার্ড পরিবর্তন',
      serverUrlSetting: 'Apps Script সার্ভার URL',
      installApp: 'অ্যাপ ইনস্টল করুন',
      installAppDesc: 'দ্রুত ব্যবহার ও অফলাইন সুবিধার জন্য হোম স্ক্রিনে যোগ করুন।',
      downloadApkTitle: 'Android মোবাইল অ্যাপ (.apk)',
      downloadApkDesc: 'সরাসরি ফোনে ইনস্টল করার জন্য RDS Library APK ফাইল ডাউনলোড করুন।',
      downloadApkBtn: 'APK ডাউনলোড করুন (v1.6)',
      iosInstallTitle: 'iPhone / iPad-এ ইনস্টল করুন',
      iosInstallStep1: '১. Safari-র নিচে Share বাটনে ট্যাপ করুন।',
      iosInstallStep2: '২. নিচে স্ক্রল করে "Add to Home Screen"-এ ট্যাপ করুন।',
      addContent: 'নতুন যোগ করুন',
      uploadFile: 'ফাইল আপলোড',
      uploadImage: 'ছবি আপলোড',
      uploadVideo: 'ভিডিও আপলোড',
      addLink: 'ওয়েব লিংক',
      addWhatsapp: 'WhatsApp গ্রুপ',
      addFacebook: 'Facebook গ্রুপ',
      newFolder: 'নতুন ফোল্ডার',
      selectFile: 'ফাইল নির্বাচন করুন (সর্বোচ্চ ২৫ MB)',
      customLogoLabel: 'ফাইলের লোগো (ঐচ্ছিক)',
      folderLogoLabel: 'ফোল্ডারের লোগো (ঐচ্ছিক)',
      editFolder: 'ফোল্ডার সম্পাদনা',
      chooseLogo: 'লোগো বেছে নিন',
      changeLogo: 'লোগো পরিবর্তন',
      removeLogo: 'লোগো মুছুন',
      logoHint: 'প্রতিটি ফাইলের জন্য আলাদা PNG, JPG বা WebP লোগো দিতে পারবেন।',
      folderLogoHint: 'প্রতিটি ফোল্ডারের জন্য আলাদা PNG, JPG বা WebP লোগো দিতে পারবেন।',
      invalidLogoImage: 'অনুগ্রহ করে একটি সঠিক ইমেজ ফাইল বেছে নিন।',
      uploading: 'আপলোড হচ্ছে...',
      uploadOfflineError: 'আপনি অফলাইনে আছেন। ফাইল আপলোড করতে ইন্টারনেট সংযোগ চালু করুন।',
      uploadNetworkError: 'আপলোড ব্যর্থ হয়েছে। ইন্টারনেট সংযোগ বা ফাইলের আকার (Apps Script সীমা ~১০–১৫ MB) পরীক্ষা করুন।',
      fileTooLarge: 'ফাইলের আকার ২৫ MB-এর বেশি হতে পারবে না।',
      invalidHttps: 'লিংক অবশ্যই https:// দিয়ে শুরু হতে হবে।',
      invalidWhatsapp: 'WhatsApp লিংকে অবশ্যই chat.whatsapp.com থাকতে হবে।',
      invalidFacebook: 'Facebook লিংকে অবশ্যই facebook.com অথবা fb.com থাকতে হবে।',
      confirmDeleteFolder: 'এই ফোল্ডারটি মুছে ফেলতে চান? এর ভেতরের ডেটা প্রভাবিত হতে পারে।',
      confirmDeleteItem: 'এই আইটেমটি স্থায়ীভাবে মুছে ফেলতে চান?',
      confirmDeleteNotice: 'এই নোটিসটি মুছতে চান?',
      confirmDeleteUser: 'এই ইউজারকে মুছে ফেলতে চান?',
      cannotDeleteSelf: 'নিজের অ্যাকাউন্ট মুছে ফেলা যাবে না।',
      sessionExpired: 'সেশন শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।',
      copiedLink: 'লিংক ক্লিপবোর্ডে কপি হয়েছে',
      savedSuccess: 'সফলভাবে সংরক্ষিত হয়েছে',
      deletedSuccess: 'সফলভাবে মুছে ফেলা হয়েছে',
      offlineSavedToast: 'অফলাইন পড়ার জন্য সংরক্ষিত হয়েছে',
      offlineRemovedToast: 'অফলাইন কপি মুছে ফেলা হয়েছে',
      downloadStarted: 'ডাউনলোড শুরু হয়েছে',
      appNameLabel: 'অ্যাপের নাম',
      defaultThemeLabel: 'ডিফল্ট থিম',
      defaultViewLabel: 'ডিফল্ট ভিউ',
      clockDefaultLabel: 'ঘড়ি চালু/বন্ধ',
      addNoticePlaceholder: 'নতুন নোটিস লিখুন...',
      addNoticeBtn: 'নোটিস যোগ করুন',
      addUserTitle: 'নতুন অ্যাডমিন/ইউজার যোগ করুন',
      addUserBtn: 'ইউজার যোগ করুন',
      selectTargetFolder: 'গন্তব্য ফোল্ডার নির্বাচন করুন',
      rootFolderName: 'হোম (মূল ফোল্ডার)',
      photoLabel: 'প্রোফাইল ছবি (ঐচ্ছিক)',
      speedLabel: 'গতি:',
      loadingText: 'লোড হচ্ছে...',
      fileDetails: 'ফাইলের বিবরণ',
      typeLabels: {
        pdf: 'PDF ডকুমেন্ট',
        image: 'ছবি',
        video: 'ভিডিও',
        file: 'ফাইল',
        link: 'ওয়েব লিংক',
        whatsapp: 'WhatsApp গ্রুপ',
        facebook: 'Facebook গ্রুপ'
      }
    },
    en: {
      appDefaultName: 'My Library',
      home: 'Home',
      favorites: 'Favorites',
      offline: 'Offline',
      exams: 'Exams',
      createExam: 'Create AI Exam',
      createExamFolder: 'Create Exam Folder',
      createSpecialExam: 'Special / Random Exam',
      simulations: 'Sims',
      createSimulation: 'Add HTML Simulation',
      createSimulationFolder: 'Simulation Folder',
      homeSimFolder: 'Home Sim Folder (Own Sheet)',
      homeSimFolders: 'Simulation Folders (Own Sheet)',
      simFolderTag: 'Simulation Sheet',
      confirmDeleteHomeSimFolder: 'Remove this simulation folder link from Home? (Data in its separate Google Sheet will remain safe.)',
      homeScriptFolder: 'Script Folder (Exam/PDF/Image/File)',
      homeScriptFolders: 'Dedicated Script Folders',
      homeExamFolder: 'Exam Folder (Own Sheet)',
      homePdfFolder: 'PDF Folder (Own Sheet)',
      homeImageFolder: 'Image Folder (Own Sheet)',
      homeVideoFolder: 'Video Folder (Own Sheet)',
      homeFileFolder: 'File Folder (Own Sheet)',
      examFolderTag: 'Exam Sheet',
      pdfFolderTag: 'PDF Sheet',
      imageFolderTag: 'Image Sheet',
      videoFolderTag: 'Video Sheet',
      fileFolderTag: 'File Sheet',
      confirmDeleteHomeScriptFolder: 'Remove this folder link from Home? (Data in its separate Google Sheet & Drive will remain safe.)',
      appsScriptCodesTool: 'Apps Script Codes (Simulation / Exam / File)',
      profile: 'Profile',
      folder: 'Folder',
      folders: 'Folders',
      file: 'File',
      files: 'Files & Links',
      notices: 'Notices',
      settings: 'Settings',
      login: 'Login',
      logout: 'Logout',
      download: 'Download',
      share: 'Share',
      pin: 'Pin',
      unpin: 'Unpin',
      delete: 'Delete',
      rename: 'Rename',
      move: 'Move Folder',
      edit: 'Edit',
      open: 'Open',
      saveOffline: 'Save Offline',
      savedOffline: 'Saved Offline',
      removeOffline: 'Remove Offline',
      retry: 'Retry',
      cancel: 'Cancel',
      save: 'Save',
      close: 'Close',
      refresh: 'Refresh',
      searchPlaceholder: 'Search across all folders...',
      searchResultsFor: 'Search results for:',
      clearSearch: 'Clear',
      sortName: 'Name (A–Z)',
      sortNewest: 'Newest first',
      sortType: 'By type',
      offlineBanner: 'Offline mode — showing saved data',
      favsSubtitle: 'Starred items saved on this device',
      offlineSubtitle: 'Files stored for reading without internet',
      storageTitle: 'Device Storage',
      storageUnavailable: 'Storage usage estimate is unavailable in this browser',
      emptyFolderTitle: 'This folder is empty',
      emptyFolderDesc: 'No folders or files have been added here yet.',
      emptySearchTitle: 'No matches found',
      emptySearchDesc: 'Try searching with a different keyword.',
      emptyFavsTitle: 'No favorites yet',
      emptyFavsDesc: 'Tap the star icon on any item to save it here.',
      emptyOfflineTitle: 'No offline files',
      emptyOfflineDesc: 'Tap Save Offline on any file to read without internet.',
      errorLoadTitle: 'Unable to load library',
      errorLoadDesc: 'Please check your connection and try again.',
      adminLoginTitle: 'Admin Login',
      adminLoginDesc: 'Sign in to manage folders, files, notices, users, and settings.',
      guestBrowseNote: 'As a guest, you can browse, read, download, favorite, and save files offline.',
      phone: 'Phone Number',
      password: 'Password',
      oldPassword: 'Old Password',
      newPassword: 'New Password (optional)',
      name: 'Name',
      title: 'Title',
      url: 'Link URL',
      preferences: 'Preferences',
      language: 'Language',
      theme: 'Theme',
      themeAuto: 'System',
      themeLight: 'Light',
      themeDark: 'Dark',
      viewMode: 'View Mode',
      gridView: 'Grid',
      listView: 'List',
      clockToggle: 'Digital Clock',
      showClock: 'Show',
      hideClock: 'Hide',
      adminTools: 'Admin Tools',
      manageNotices: 'Manage Notices',
      appSettings: 'App Settings',
      manageUsers: 'Manage Users',
      editProfile: 'Edit Profile',
      changePassword: 'Change Password',
      serverUrlSetting: 'Apps Script Server URL',
      installApp: 'Install App',
      installAppDesc: 'Add to your home screen for quick launch and offline reading.',
      downloadApkTitle: 'Android Mobile App (.apk)',
      downloadApkDesc: 'Download the RDS Library APK file to install directly on your Android phone.',
      downloadApkBtn: 'Download APK (v1.6)',
      iosInstallTitle: 'Install on iPhone / iPad',
      iosInstallStep1: '1. Tap the Share button in Safari.',
      iosInstallStep2: '2. Scroll down and tap "Add to Home Screen".',
      addContent: 'Add Content',
      uploadFile: 'Upload File',
      uploadImage: 'Upload Image',
      uploadVideo: 'Upload Video',
      addLink: 'Add Link',
      addWhatsapp: 'WhatsApp Group',
      addFacebook: 'Facebook Group',
      newFolder: 'New Folder',
      selectFile: 'Select file (max 25 MB)',
      customLogoLabel: 'File Logo (Optional)',
      folderLogoLabel: 'Folder Logo (Optional)',
      editFolder: 'Edit Folder',
      chooseLogo: 'Choose Logo',
      changeLogo: 'Change Logo',
      removeLogo: 'Remove Logo',
      logoHint: 'Upload a custom PNG, JPG, or WebP logo for this file.',
      folderLogoHint: 'Upload a custom PNG, JPG, or WebP logo for this folder.',
      invalidLogoImage: 'Please select a valid image file.',
      uploading: 'Uploading...',
      uploadOfflineError: 'You are offline. Please connect to the internet to upload files.',
      uploadNetworkError: 'Upload failed. Check your connection or try a smaller file (Apps Script limit is ~10–15 MB).',
      fileTooLarge: 'File size cannot exceed 25 MB.',
      invalidHttps: 'URL must start with https://',
      invalidWhatsapp: 'WhatsApp URL must contain chat.whatsapp.com',
      invalidFacebook: 'Facebook URL must contain facebook.com or fb.com',
      confirmDeleteFolder: 'Delete this folder? Contents inside may become inaccessible.',
      confirmDeleteItem: 'Permanently delete this item?',
      confirmDeleteNotice: 'Delete this notice?',
      confirmDeleteUser: 'Delete this user?',
      cannotDeleteSelf: 'You cannot delete your own account.',
      sessionExpired: 'Session expired. Please sign in again.',
      copiedLink: 'Link copied to clipboard',
      savedSuccess: 'Saved successfully',
      deletedSuccess: 'Deleted successfully',
      offlineSavedToast: 'Saved for offline reading',
      offlineRemovedToast: 'Removed from offline storage',
      downloadStarted: 'Download started',
      appNameLabel: 'App Name',
      defaultThemeLabel: 'Default Theme',
      defaultViewLabel: 'Default View',
      clockDefaultLabel: 'Show Clock by Default',
      addNoticePlaceholder: 'Write a new notice...',
      addNoticeBtn: 'Add Notice',
      addUserTitle: 'Add Admin User',
      addUserBtn: 'Add User',
      selectTargetFolder: 'Select Destination Folder',
      rootFolderName: 'Home (Root)',
      photoLabel: 'Profile Photo (optional)',
      speedLabel: 'Speed:',
      loadingText: 'Loading...',
      fileDetails: 'File Details',
      typeLabels: {
        pdf: 'PDF Document',
        image: 'Image',
        video: 'Video',
        file: 'File',
        link: 'Web Link',
        whatsapp: 'WhatsApp Group',
        facebook: 'Facebook Group'
      }
    }
  };

  function safeLSGet(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (e) {
      return fallback;
    }
  }

  /* ------------------------------------------------------------------------
   * 3. Application State
   * ------------------------------------------------------------------------ */
  const state = {
    lang: safeLSGet(LS_KEYS.LANG, 'bn') || 'bn',
    token: safeLSGet(LS_KEYS.TOKEN, '') || '',
    user: null,
    activeTab: 'home',
    currentFolderId: '',
    searchQuery: '',
    sortBy: 'name',
    viewMode: safeLSGet(LS_KEYS.VIEW, '') || '',
    themeOverride: safeLSGet(LS_KEYS.THEME, '') || '',
    clockLocalOverride: safeLSGet(LS_KEYS.CLOCK_LOCAL, null),
    settings: {
      appName: 'My Library',
      theme: 'auto',
      clockEnabled: 'true',
      defaultView: 'grid'
    },
    folders: [],
    items: [],
    allItems: [],
    notices: [],
    favorites: readJsonLS(LS_KEYS.FAVS, []),
    offlineIds: new Set(),
    offlineRecords: [],
    loadingHome: false,
    errorHome: null,
    loadingFavs: false,
    deferredInstallPrompt: null,
    isStandalone:
      Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true,
    thumbUrlCache: new Map(), // itemId -> objectURL for uploaded image thumbnails
    itemLogos: readJsonLS(LS_KEYS.ITEM_LOGOS, {}),
    folderLogos: readJsonLS(LS_KEYS.FOLDER_LOGOS, {}),
    homeSimFolders: [],
    homeScriptFolders: [],
    activeViewerBlobUrls: []
  };

  /* ------------------------------------------------------------------------
   * 4. Helper Utilities
   * ------------------------------------------------------------------------ */
  function t(key) {
    const dict = I18N[state.lang] || I18N.bn;
    return dict[key] !== undefined ? dict[key] : key;
  }

  function readJsonLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function getApiUrl() {
    return (safeLSGet(LS_KEYS.API_URL, DEFAULT_API_URL) || DEFAULT_API_URL).trim();
  }

  function isPlaceholderApiUrl(url) {
    return !url || /YOUR_|PLACEHOLDER|EXAMPLE/i.test(url) || !url.startsWith('http');
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return '';
    const units = ['B', 'KB', 'MB', 'GB'];
    let idx = 0;
    let val = n;
    while (val >= 1024 && idx < units.length - 1) {
      val /= 1024;
      idx++;
    }
    return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
  }

  function formatDateShort(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString(state.lang === 'bn' ? 'bn-BD' : 'en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function isPinned(val) {
    return val === true || val === 'true' || val === 1 || val === '1';
  }

  function isLinkType(type) {
    return type === 'link' || type === 'whatsapp' || type === 'facebook';
  }

  function isValidLogoUrl(value) {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (!trimmed) return false;
    if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
      return true;
    }
    return /^https:\/\//i.test(trimmed);
  }

  const MAX_SHEET_CELL_CHARS = 45000;

  function getResolvedItemLogo(item) {
    if (!item) return '';
    if (isValidLogoUrl(item.logo)) return item.logo.trim();
    if (isValidLogoUrl(item.icon)) return item.icon.trim();
    const idStr = String(item.id ?? '');
    if (idStr) {
      const serverKey = `logo_item_${idStr}`;
      if (state.settings && Object.prototype.hasOwnProperty.call(state.settings, serverKey)) {
        const serverVal = state.settings[serverKey];
        return isValidLogoUrl(serverVal) ? serverVal.trim() : '';
      }
      if (isValidLogoUrl(state.itemLogos[idStr])) {
        return state.itemLogos[idStr].trim();
      }
    }
    return '';
  }

  async function syncLogoKeysToServer(patchObj) {
    if (!isAdmin() || !patchObj || Object.keys(patchObj).length === 0) return;
    const nextSettings = {
      ...state.settings,
      appName: state.settings.appName || 'My Library',
      theme: state.settings.theme || 'auto',
      defaultView: state.settings.defaultView || 'grid',
      clockEnabled: String(state.settings.clockEnabled ?? 'true')
    };
    for (const [k, v] of Object.entries(patchObj)) {
      if (typeof v === 'string' && v.length <= MAX_SHEET_CELL_CHARS) {
        nextSettings[k] = v;
      }
    }
    state.settings = nextSettings;
    try {
      await apiPost('saveSettings', { settings: nextSettings }, { silent: true });
    } catch (e) {
      // Keep local fallback when offline or if server rejects payload
    }
  }

  function setLocalItemLogo(itemId, logoUrl, syncToServer = false) {
    const idStr = String(itemId ?? '');
    if (!idStr) return Promise.resolve();
    const valid = isValidLogoUrl(logoUrl) ? logoUrl.trim() : '';
    if (valid) {
      state.itemLogos[idStr] = valid;
    } else {
      delete state.itemLogos[idStr];
    }
    if (state.settings) {
      state.settings[`logo_item_${idStr}`] = valid;
    }
    try {
      localStorage.setItem(LS_KEYS.ITEM_LOGOS, JSON.stringify(state.itemLogos));
    } catch (e) {}
    if (syncToServer) {
      return syncLogoKeysToServer({ [`logo_item_${idStr}`]: valid });
    }
    return Promise.resolve();
  }

  function findNewlyCreatedItemId(previousItems, nextItems, title, folderId = '') {
    const prevIds = new Set(previousItems.map((it) => String(it.id)));
    const added = nextItems.filter((it) => !prevIds.has(String(it.id)));
    const targetTitle = String(title || '').trim();
    const targetFolder = String(folderId || '');

    const exact = added.find(
      (it) =>
        String(it.title || '').trim() === targetTitle &&
        String(it.folderId || '') === targetFolder
    );
    if (exact) return String(exact.id);

    const byTitle = added.find((it) => String(it.title || '').trim() === targetTitle);
    if (byTitle) return String(byTitle.id);

    if (added.length > 0) return String(added[added.length - 1].id);

    const fallback = nextItems.find(
      (it) =>
        String(it.title || '').trim() === targetTitle &&
        String(it.folderId || '') === targetFolder
    );
    return fallback ? String(fallback.id) : '';
  }

  function getResolvedFolderLogo(folder) {
    if (!folder) return '';
    if (isValidLogoUrl(folder.logo)) return folder.logo.trim();
    if (isValidLogoUrl(folder.icon)) return folder.icon.trim();
    const idStr = String(folder.id ?? '');
    if (idStr) {
      const serverKey = `logo_folder_${idStr}`;
      if (state.settings && Object.prototype.hasOwnProperty.call(state.settings, serverKey)) {
        const serverVal = state.settings[serverKey];
        return isValidLogoUrl(serverVal) ? serverVal.trim() : '';
      }
      if (isValidLogoUrl(state.folderLogos[idStr])) {
        return state.folderLogos[idStr].trim();
      }
    }
    return '';
  }

  function setLocalFolderLogo(folderId, logoUrl, syncToServer = false) {
    const idStr = String(folderId ?? '');
    if (!idStr) return Promise.resolve();
    const valid = isValidLogoUrl(logoUrl) ? logoUrl.trim() : '';
    if (valid) {
      state.folderLogos[idStr] = valid;
    } else {
      delete state.folderLogos[idStr];
    }
    if (state.settings) {
      state.settings[`logo_folder_${idStr}`] = valid;
    }
    try {
      localStorage.setItem(LS_KEYS.FOLDER_LOGOS, JSON.stringify(state.folderLogos));
    } catch (e) {}
    if (syncToServer) {
      return syncLogoKeysToServer({ [`logo_folder_${idStr}`]: valid });
    }
    return Promise.resolve();
  }

  function syncMissingLocalLogosToServer(serverSettings = {}) {
    if (!isAdmin()) return;
    const patch = {};
    for (const [id, val] of Object.entries(state.itemLogos || {})) {
      const key = `logo_item_${id}`;
      if (
        isValidLogoUrl(val) &&
        val.trim().length <= MAX_SHEET_CELL_CHARS &&
        !isValidLogoUrl(serverSettings[key])
      ) {
        patch[key] = val.trim();
      }
    }
    for (const [id, val] of Object.entries(state.folderLogos || {})) {
      const key = `logo_folder_${id}`;
      if (
        isValidLogoUrl(val) &&
        val.trim().length <= MAX_SHEET_CELL_CHARS &&
        !isValidLogoUrl(serverSettings[key])
      ) {
        patch[key] = val.trim();
      }
    }
    if (Object.keys(patch).length > 0) {
      syncLogoKeysToServer(patch);
    }
  }

  function findNewlyCreatedFolderId(previousFolders, nextFolders, name, parentId = '') {
    const prevIds = new Set(previousFolders.map((f) => String(f.id)));
    const added = nextFolders.filter((f) => !prevIds.has(String(f.id)));
    const targetName = String(name || '').trim();
    const targetParent = String(parentId || '');

    const exact = added.find(
      (f) =>
        String(f.name || '').trim() === targetName &&
        String(f.parentId || '') === targetParent
    );
    if (exact) return String(exact.id);

    const byName = added.find((f) => String(f.name || '').trim() === targetName);
    if (byName) return String(byName.id);

    if (added.length > 0) return String(added[added.length - 1].id);

    const fallback = nextFolders.find(
      (f) =>
        String(f.name || '').trim() === targetName &&
        String(f.parentId || '') === targetParent
    );
    return fallback ? String(fallback.id) : '';
  }

  function isAdmin() {
    return Boolean(state.token && state.user);
  }

  function getEffectiveView() {
    if (state.viewMode === 'grid' || state.viewMode === 'list') {
      return state.viewMode;
    }
    return state.settings.defaultView === 'list' ? 'list' : 'grid';
  }

  function getEffectiveThemeMode() {
    if (state.themeOverride === 'light' || state.themeOverride === 'dark') {
      return state.themeOverride;
    }
    const serverTheme = (state.settings.theme || 'auto').toLowerCase();
    if (serverTheme === 'light' || serverTheme === 'dark') {
      return serverTheme;
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function isClockVisible() {
    if (state.clockLocalOverride === 'true') return true;
    if (state.clockLocalOverride === 'false') return false;
    return String(state.settings.clockEnabled) !== 'false';
  }

  function showToast(message, variant) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast' + (variant ? ` toast-${variant}` : '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 3200);
  }

  function base64ToBlob(base64, mimeType) {
    const clean = String(base64 || '').replace(/^data:[^;]+;base64,/, '');
    const byteChars = atob(clean);
    const chunkSize = 8192;
    const byteArrays = [];
    for (let offset = 0; offset < byteChars.length; offset += chunkSize) {
      const slice = byteChars.slice(offset, offset + chunkSize);
      const byteNumbers = new Array(slice.length);
      for (let i = 0; i < slice.length; i++) {
        byteNumbers[i] = slice.charCodeAt(i);
      }
      byteArrays.push(new Uint8Array(byteNumbers));
    }
    return new Blob(byteArrays, { type: mimeType || 'application/octet-stream' });
  }

  function base64ToUint8Array(base64) {
    const clean = String(base64 || '').replace(/^data:[^;]+;base64,/, '');
    const raw = atob(clean);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      arr[i] = raw.charCodeAt(i);
    }
    return arr;
  }

  /* ------------------------------------------------------------------------
   * 5. IndexedDB Offline Storage ("libraryOffline" -> "files")
   * ------------------------------------------------------------------------ */
  const OfflineDB = {
    dbPromise: null,

    open() {
      if (this.dbPromise) return this.dbPromise;
      this.dbPromise = new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) {
          reject(new Error('IndexedDB not supported'));
          return;
        }
        const req = indexedDB.open('libraryOffline', 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('files')) {
            db.createObjectStore('files', { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      return this.dbPromise;
    },

    async putFile(record) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },

    async getFile(id) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readonly');
        const req = tx.objectStore('files').get(String(id));
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    },

    async getAllFiles() {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readonly');
        const req = tx.objectStore('files').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    },

    async deleteFile(id) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').delete(String(id));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  };

  async function refreshOfflineIndex() {
    try {
      const records = await OfflineDB.getAllFiles();
      state.offlineRecords = records.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
      state.offlineIds = new Set(records.map((r) => String(r.id)));
    } catch (e) {
      state.offlineRecords = [];
      state.offlineIds = new Set();
    }
  }

  /* ------------------------------------------------------------------------
   * 6. API Client (GET & POST to Google Apps Script)
   * ------------------------------------------------------------------------ */
  function handleSessionError(errorMsg) {
    if (
      typeof errorMsg === 'string' &&
      (errorMsg.includes('session শেষ') || errorMsg.includes('login করুন'))
    ) {
      localStorage.removeItem(LS_KEYS.TOKEN);
      state.token = '';
      state.user = null;
      syncAdminUI();
      renderProfileTab();
      showToast(t('sessionExpired'), 'error');
      openLoginSheet();
      return true;
    }
    return false;
  }

  async function apiGet(action, params = {}, options = {}) {
    const base = getApiUrl();
    const pairs = [`action=${encodeURIComponent(action)}`];
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null) continue;
      // Preserve explicit empty string (e.g. folderId=)
      pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
    const url = `${base}${base.includes('?') ? '&' : '?'}${pairs.join('&')}`;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), options.timeoutMs || 12000) : null;
    try {
      const res = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      const data = await res.json();
      if (!data || data.ok === false) {
        const msg = (data && data.error) || 'Request failed';
        if (!handleSessionError(msg) && !options.silent) {
          showToast(msg, 'error');
        }
        throw new Error(msg);
      }
      return data;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  async function apiPost(action, payload = {}, options = {}) {
    const base = getApiUrl();
    const bodyObj = { action, ...payload };
    if (state.token && !bodyObj.token) {
      bodyObj.token = state.token;
    }
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(bodyObj)
    });
    const data = await res.json();
    if (!data || data.ok === false) {
      const msg = (data && data.error) || 'Request failed';
      if (!handleSessionError(msg) && !options.silent) {
        showToast(msg, 'error');
      }
      throw new Error(msg);
    }
    return data;
  }

  function buildUploadBodyString(payload, includeLogo = true) {
    const bodyObj = {
      action: 'uploadFile',
      token: state.token,
      folderId: payload.folderId || '',
      title: payload.title,
      mime: payload.mime || 'application/octet-stream',
      data: payload.data
    };
    if (includeLogo && payload.logo) {
      bodyObj.logo = payload.logo;
    }
    return JSON.stringify(bodyObj);
  }

  function sendUploadXhr(base, bodyStr, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', base, true);
      xhr.timeout = 180000;
      xhr.setRequestHeader('Content-Type', 'text/plain;charset=utf-8');

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && typeof onProgress === 'function') {
          const pct = Math.min(95, Math.round((evt.loaded / evt.total) * 65) + 30);
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText);
          if (!data || data.ok === false) {
            const msg = (data && data.error) || 'Upload failed';
            const err = new Error(msg);
            err.isServerBusinessError = true;
            reject(err);
            return;
          }
          if (typeof onProgress === 'function') onProgress(100);
          resolve(data);
        } catch (parseErr) {
          reject(new Error('Invalid server response'));
        }
      };

      xhr.onerror = () => reject(new Error('XHR network error'));
      xhr.ontimeout = () => reject(new Error('XHR timeout'));
      xhr.send(bodyStr);
    });
  }

  async function sendUploadFetch(base, bodyStr, onProgress) {
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: bodyStr,
      redirect: 'follow'
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('Invalid server response');
    }
    if (!data || data.ok === false) {
      const msg = (data && data.error) || 'Upload failed';
      const err = new Error(msg);
      err.isServerBusinessError = true;
      throw err;
    }
    if (typeof onProgress === 'function') onProgress(100);
    return data;
  }

  // Upload helper using XHR for progress, with automatic fetch & logo-free fallbacks
  async function apiUploadWithProgress(payload, onProgress) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offlineMsg = t('uploadOfflineError');
      showToast(offlineMsg, 'error');
      throw new Error(offlineMsg);
    }

    const base = getApiUrl();
    const primaryBody = buildUploadBodyString(payload, true);

    try {
      return await sendUploadXhr(base, primaryBody, onProgress);
    } catch (xhrErr) {
      if (xhrErr && xhrErr.isServerBusinessError) {
        if (!handleSessionError(xhrErr.message)) {
          showToast(xhrErr.message, 'error');
        }
        throw xhrErr;
      }
      try {
        return await sendUploadFetch(base, primaryBody, onProgress);
      } catch (fetchErr) {
        if (fetchErr && fetchErr.isServerBusinessError) {
          if (!handleSessionError(fetchErr.message)) {
            showToast(fetchErr.message, 'error');
          }
          throw fetchErr;
        }
        if (payload.logo) {
          try {
            const bodyWithoutLogo = buildUploadBodyString(payload, false);
            return await sendUploadFetch(base, bodyWithoutLogo, onProgress);
          } catch (fallbackErr) {
            if (fallbackErr && fallbackErr.isServerBusinessError) {
              if (!handleSessionError(fallbackErr.message)) {
                showToast(fallbackErr.message, 'error');
              }
              throw fallbackErr;
            }
          }
        }
        const netMsg = t('uploadNetworkError');
        showToast(netMsg, 'error');
        throw new Error(netMsg);
      }
    }
  }

  /* ------------------------------------------------------------------------
   * 7. SVG Icon Library (Lucide Style)
   * ------------------------------------------------------------------------ */
  const ICONS = {
    folder: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>`,
    pdf: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15v-2h1.5a1.5 1.5 0 0 0 0-3H9v5"/><path d="M14 13h1a1 1 0 0 1 1 1v0a1 1 0 0 1-1 1h-1v-2Z"/></svg>`,
    image: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`,
    video: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="2" y="5" rx="2"/><path d="m16 10 5-3v10l-5-3Z"/></svg>`,
    file: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    link: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    whatsapp: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
    facebook: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`,
    star: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    starFilled: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    pin: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
    download: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    share: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
    more: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>`,
    grid: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>`,
    list: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
    sun: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
    moon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
    trash: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
    chevronRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
    offlineSave: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17V3"/><path d="m6 11 6 6 6-6"/><path d="M19 21H5"/></svg>`,
    exam: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>`,
    simulation: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/></svg>`
  };

  /* ------------------------------------------------------------------------
   * 8. Theme, Language, Clock & Top Bar Synchronization
   * ------------------------------------------------------------------------ */
  function applyTheme() {
    const mode = getEffectiveThemeMode();
    if (mode === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.getElementById('meta-theme-color').setAttribute('content', '#131A26');
    } else {
      document.documentElement.removeAttribute('data-theme');
      document.getElementById('meta-theme-color').setAttribute('content', '#1D4ED8');
    }
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.innerHTML = mode === 'dark' ? ICONS.sun : ICONS.moon;
    }
  }

  function applyLanguageStrings() {
    document.documentElement.lang = state.lang;
    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn) langBtn.textContent = state.lang === 'bn' ? 'EN' : 'বাং';

    document.getElementById('offline-banner-text').textContent = t('offlineBanner');
    document.getElementById('notice-title-text').textContent = t('notices');
    document.getElementById('search-input').placeholder = t('searchPlaceholder');
    document.getElementById('search-reset-link').textContent = t('clearSearch');

    const sortSel = document.getElementById('sort-select');
    sortSel.options[0].textContent = t('sortName');
    sortSel.options[1].textContent = t('sortNewest');
    sortSel.options[2].textContent = t('sortType');

    document.getElementById('nav-home-label').textContent = t('home');
    document.getElementById('nav-favs-label').textContent = t('favorites');
    document.getElementById('nav-offline-label').textContent = t('offline');
    const navExamsEl = document.getElementById('nav-exams-label');
    if (navExamsEl) navExamsEl.textContent = t('exams');
    const navSimEl = document.getElementById('nav-simulations-label');
    if (navSimEl) navSimEl.textContent = t('simulations');
    document.getElementById('nav-profile-label').textContent = t('profile');

    document.getElementById('favs-heading').textContent = t('favorites');
    document.getElementById('favs-subheading').textContent = t('favsSubtitle');
    document.getElementById('favs-refresh-label').textContent = t('refresh');

    document.getElementById('offline-heading').textContent = t('offline');
    document.getElementById('offline-subheading').textContent = t('offlineSubtitle');
    document.getElementById('storage-title').textContent = t('storageTitle');
    document.getElementById('vid-speed-label').textContent = t('speedLabel');
    document.getElementById('pdf-loading-text').textContent = t('loadingText');
    window.dispatchEvent(new CustomEvent('lib:statechange', { detail: { lang: state.lang } }));
  }

  function applySettingsToUI() {
    const appName = (state.settings && state.settings.appName) || t('appDefaultName');
    document.title = appName;
    const titleEl = document.getElementById('app-title');
    if (titleEl) titleEl.textContent = appName;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', appName);

    const viewBtn = document.getElementById('view-toggle-btn');
    if (viewBtn) {
      viewBtn.innerHTML = getEffectiveView() === 'grid' ? ICONS.list : ICONS.grid;
    }

    const clockEl = document.getElementById('clock-widget');
    if (clockEl) {
      clockEl.classList.toggle('hidden', !isClockVisible());
    }

    applyTheme();
  }

  function syncAdminUI() {
    const fab = document.getElementById('admin-fab');
    const noticeShortcut = document.getElementById('notice-manage-shortcut');
    const topProfileBtn = document.getElementById('top-profile-btn');
    const admin = isAdmin();

    fab.classList.toggle('hidden', !admin);
    noticeShortcut.classList.toggle('hidden', !admin);

    if (admin && state.user) {
      if (state.user.photo) {
        topProfileBtn.innerHTML = `<img src="${escapeHtml(state.user.photo)}" alt="${escapeHtml(state.user.name || 'Admin')}" class="avatar-circle" />`;
      } else {
        const initial = (state.user.name || 'A').trim().charAt(0).toUpperCase();
        topProfileBtn.innerHTML = `<span class="avatar-circle">${escapeHtml(initial)}</span>`;
      }
    } else {
      topProfileBtn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    }

    window.dispatchEvent(
      new CustomEvent('lib:authchange', {
        detail: {
          isAdmin: admin,
          user: admin && state.user ? state.user : null,
          token: admin ? state.token : ''
        }
      })
    );
  }

  function updateClockTick() {
    const timeEl = document.getElementById('clock-time');
    const dateEl = document.getElementById('clock-date');
    if (!timeEl || !dateEl) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    timeEl.textContent = `${hh}:${mm}:${ss}`;

    try {
      dateEl.textContent = now.toLocaleDateString(state.lang === 'bn' ? 'bn-BD' : 'en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (e) {
      dateEl.textContent = now.toDateString();
    }
  }

  /* ------------------------------------------------------------------------
   * 9. Notice Marquee
   * ------------------------------------------------------------------------ */
  function renderNotices() {
    const bar = document.getElementById('notice-bar');
    const track = document.getElementById('notice-marquee-track');
    if (!state.notices || state.notices.length === 0) {
      bar.classList.add('hidden');
      track.innerHTML = '';
      return;
    }

    bar.classList.remove('hidden');
    const joined = state.notices.map((n) => n.text).filter(Boolean).join(' • ');
    const spanHtml = `<span class="notice-marquee-item">${escapeHtml(joined)}</span>`;
    // Duplicate text track for seamless infinite horizontal scroll
    track.innerHTML = spanHtml + spanHtml;
    const duration = Math.max(16, Math.min(60, Math.round(joined.length * 0.24)));
    track.style.setProperty('--marquee-duration', `${duration}s`);
  }

  async function fetchNotices(silent = true) {
    try {
      const res = await apiGet('listNotices', {}, { silent });
      state.notices = Array.isArray(res.notices) ? res.notices : [];
      renderNotices();
    } catch (e) {
      // Keep existing notices if offline
    }
  }

  /* ------------------------------------------------------------------------
   * 10. Folder Hierarchy, Sorting & Path Computation
   * ------------------------------------------------------------------------ */
  function buildFolderMap() {
    const map = new Map();
    for (const f of state.folders) {
      map.set(String(f.id), f);
    }
    return map;
  }

  function getFolderPathString(folderId) {
    if (!folderId) return t('rootFolderName');
    const map = buildFolderMap();
    const chain = [];
    let cur = String(folderId);
    const seen = new Set();
    while (cur && map.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      const f = map.get(cur);
      chain.unshift(f.name);
      cur = f.parentId ? String(f.parentId) : '';
    }
    return [t('home'), ...chain].join(' > ');
  }

  function getBreadcrumbTrail(folderId) {
    const map = buildFolderMap();
    const trail = [];
    let cur = folderId ? String(folderId) : '';
    const seen = new Set();
    while (cur && map.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      const f = map.get(cur);
      trail.unshift({ id: String(f.id), name: f.name });
      cur = f.parentId ? String(f.parentId) : '';
    }
    trail.unshift({ id: '', name: t('home') });
    return trail;
  }

  function sortEntries(entries, isFolderList = false) {
    const arr = [...entries];
    arr.sort((a, b) => {
      const pinDiff = (isPinned(b.pinned) ? 1 : 0) - (isPinned(a.pinned) ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;

      if (state.sortBy === 'newest' && !isFolderList) {
        const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (db !== da) return db - da;
      } else if (state.sortBy === 'type' && !isFolderList) {
        const ta = String(a.type || '');
        const tb = String(b.type || '');
        if (ta !== tb) return ta.localeCompare(tb);
      }

      const na = String(a.name || a.title || '');
      const nb = String(b.name || b.title || '');
      return na.localeCompare(nb, state.lang === 'bn' ? 'bn' : 'en', { sensitivity: 'base' });
    });
    return arr;
  }

  /* ------------------------------------------------------------------------
   * 11. Data Fetching & Favorites Pruning
   * ------------------------------------------------------------------------ */
  async function loadInitialData() {
    state.loadingHome = true;
    state.errorHome = null;
    renderHome();

    // Verify existing token if present
    if (state.token) {
      try {
        const meRes = await apiGet('me', { token: state.token }, { silent: true });
        if (meRes && meRes.user) {
          state.user = meRes.user;
        } else {
          localStorage.removeItem(LS_KEYS.TOKEN);
          state.token = '';
          state.user = null;
        }
      } catch (e) {
        // If offline, keep token silently; session errors are handled in apiGet
      }
      syncAdminUI();
    }

    try {
      const [settingsRes, noticesRes, foldersRes, itemsRes] = await Promise.all([
        apiGet('getSettings', {}, { silent: true }).catch(() => null),
        apiGet('listNotices', {}, { silent: true }).catch(() => null),
        apiGet('listFolders', {}, { silent: true }),
        apiGet('listItems', { folderId: state.currentFolderId }, { silent: true })
      ]);

      if (settingsRes && settingsRes.settings) {
        state.settings = { ...state.settings, ...settingsRes.settings };
        applySettingsToUI();
        window.dispatchEvent(
          new CustomEvent('lib:settings-loaded', { detail: { settings: settingsRes.settings } })
        );
        if (isAdmin()) {
          syncMissingLocalLogosToServer(settingsRes.settings);
        }
      }
      if (noticesRes && Array.isArray(noticesRes.notices)) {
        state.notices = noticesRes.notices;
        renderNotices();
      }

      state.folders = Array.isArray(foldersRes.folders) ? foldersRes.folders : [];
      state.items = Array.isArray(itemsRes.items) ? itemsRes.items : [];
      localStorage.setItem(LS_KEYS.LAST_SYNC, String(Date.now()));
      state.errorHome = null;

      // Background refresh of all items to keep Favorites accurate & pruned
      refreshAllItemsForFavorites(true);
    } catch (err) {
      state.errorHome = err.message || t('errorLoadTitle');
    } finally {
      state.loadingHome = false;
      renderHome();
      renderProfileTab();
    }
  }

  async function loadCurrentFolder() {
    state.loadingHome = true;
    state.errorHome = null;
    renderHome();

    try {
      const params = state.searchQuery
        ? { search: state.searchQuery }
        : { folderId: state.currentFolderId || '' };

      const [foldersRes, itemsRes] = await Promise.all([
        apiGet('listFolders', {}, { silent: true }),
        apiGet('listItems', params, { silent: true })
      ]);

      state.folders = Array.isArray(foldersRes.folders) ? foldersRes.folders : [];
      state.items = Array.isArray(itemsRes.items) ? itemsRes.items : [];
      localStorage.setItem(LS_KEYS.LAST_SYNC, String(Date.now()));
    } catch (err) {
      state.errorHome = err.message || t('errorLoadTitle');
    } finally {
      state.loadingHome = false;
      renderHome();
    }
  }

  async function refreshAllItemsForFavorites(silent = false) {
    if (!silent) {
      state.loadingFavs = true;
      renderFavoritesTab();
    }
    try {
      const res = await apiGet('listItems', {}, { silent: true });
      const all = Array.isArray(res.items) ? res.items : [];
      state.allItems = all;

      // Prune favorite IDs that no longer exist on the server
      const validSet = new Set(all.map((it) => String(it.id)));
      const pruned = state.favorites.filter((id) => validSet.has(String(id)));
      if (pruned.length !== state.favorites.length) {
        state.favorites = pruned;
        localStorage.setItem(LS_KEYS.FAVS, JSON.stringify(pruned));
      }
    } catch (e) {
      // Keep existing favorites if offline
    } finally {
      state.loadingFavs = false;
      if (state.activeTab === 'favorites') {
        renderFavoritesTab();
      }
    }
  }

  /* ------------------------------------------------------------------------
   * 12. Rendering: Breadcrumbs, Folders, Items, Favorites, Offline, Profile
   * ------------------------------------------------------------------------ */
  function renderBreadcrumbs() {
    const nav = document.getElementById('breadcrumbs');
    if (state.searchQuery) {
      nav.innerHTML = '';
      return;
    }
    const trail = getBreadcrumbTrail(state.currentFolderId);
    nav.innerHTML = trail
      .map((c, idx) => {
        const active = idx === trail.length - 1;
        const sep = idx > 0 ? `<span class="crumb-sep" aria-hidden="true">/</span>` : '';
        return `${sep}<button type="button" class="crumb-btn ${active ? 'active' : ''}" data-crumb-id="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`;
      })
      .join('');
  }

  function renderSkeletonGrid() {
    return `<div class="skeleton-grid">${Array.from({ length: 6 })
      .map(
        () => `
        <div class="skeleton-card">
          <div class="shimmer" style="height:76px;width:100%;"></div>
          <div class="shimmer" style="height:14px;width:78%;"></div>
          <div class="shimmer" style="height:12px;width:48%;"></div>
        </div>`
      )
      .join('')}</div>`;
  }

  function renderFolderCard(folder) {
    const pinned = isPinned(folder.pinned);
    const childCount = state.folders.filter(
      (f) => String(f.parentId || '') === String(folder.id)
    ).length;

    const adminActions = isAdmin()
      ? `<div class="card-actions">
           <div class="card-actions-group">
             <button type="button" class="card-action-btn ${pinned ? 'pin-active' : ''}" data-action="pin-folder" data-id="${escapeHtml(folder.id)}" title="${t(pinned ? 'unpin' : 'pin')}" aria-label="${t(pinned ? 'unpin' : 'pin')}">${ICONS.pin}</button>
           </div>
           <div class="card-actions-group">
             <button type="button" class="card-action-btn" data-action="folder-menu" data-id="${escapeHtml(folder.id)}" title="${t('edit')}" aria-label="${t('edit')}">${ICONS.more}</button>
           </div>
         </div>`
      : '';

    const customLogo = getResolvedFolderLogo(folder);
    const visualHtml = customLogo
      ? `<img class="card-logo" src="${escapeHtml(customLogo)}" alt="${escapeHtml(folder.name)}" loading="lazy" />`
      : `<span class="type-icon-box type-folder">${ICONS.folder}</span>`;

    return `
      <article class="lib-card" data-folder-id="${escapeHtml(folder.id)}">
        <button type="button" class="lib-card-main" data-open-folder="${escapeHtml(folder.id)}">
          <div class="card-visual">
            ${pinned ? `<span class="card-pin-mark" aria-label="${t('pin')}">${ICONS.pin}</span>` : ''}
            ${visualHtml}
          </div>
          <div class="card-body">
            <div class="card-title">${escapeHtml(folder.name)}</div>
            <div class="card-meta">
              <span>${t('folder')}</span>
              ${childCount > 0 ? `<span aria-hidden="true">·</span><span class="tabular-text">${childCount}</span>` : ''}
            </div>
          </div>
        </button>
        ${adminActions}
      </article>
    `;
  }

  function renderItemCard(item, showPath = false) {
    const idStr = String(item.id);
    const type = item.type || 'file';
    const isFav = state.favorites.includes(idStr);
    const pinned = isPinned(item.pinned);
    const isLink = isLinkType(type);
    const isSavedOffline = state.offlineIds.has(idStr);

    const typeMap = t('typeLabels');
    const typeLabel = typeMap[type] || type;
    const sizeLabel = !isLink && item.size ? formatBytes(item.size) : '';
    const dateLabel = item.createdAt ? formatDateShort(item.createdAt) : '';
    const metaParts = [typeLabel, sizeLabel, dateLabel].filter(Boolean);

    // Custom file logo takes top priority, then image thumbnail, then semantic type icon
    const customLogo = getResolvedItemLogo(item);
    let visualHtml = `<span class="type-icon-box type-${escapeHtml(type)}">${ICONS[type] || ICONS.file}</span>`;
    if (customLogo) {
      visualHtml = `<img class="card-logo" src="${escapeHtml(customLogo)}" alt="${escapeHtml(item.title)}" loading="lazy" />`;
    } else if (type === 'image') {
      const thumbSrc = state.thumbUrlCache.get(idStr) || (item.url && !item.fileId ? item.url : '');
      if (thumbSrc) {
        visualHtml = `<img class="card-thumb" src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(item.title)}" loading="lazy" referrerpolicy="no-referrer" />`;
      } else {
        visualHtml = `<span class="type-icon-box type-image" data-lazy-thumb="${escapeHtml(idStr)}">${ICONS.image}</span>`;
      }
    }

    const folderPathHtml = showPath
      ? `<div class="card-path">${escapeHtml(getFolderPathString(item.folderId))}</div>`
      : '';

    const mainOpenAttrs = isLink
      ? `href="${escapeHtml(item.url || '#')}" target="_blank" rel="noopener noreferrer" data-open-link="${escapeHtml(idStr)}"`
      : `type="button" data-open-item="${escapeHtml(idStr)}"`;

    const mainTag = isLink ? 'a' : 'button';

    const offlineBtn = !isLink
      ? `<button type="button" class="card-action-btn ${isSavedOffline ? 'offline-saved' : ''}" data-action="toggle-offline" data-id="${escapeHtml(idStr)}" title="${t(isSavedOffline ? 'savedOffline' : 'saveOffline')}" aria-label="${t(isSavedOffline ? 'savedOffline' : 'saveOffline')}">${isSavedOffline ? ICONS.check : ICONS.offlineSave}</button>`
      : '';

    const downloadBtn = !isLink
      ? `<button type="button" class="card-action-btn" data-action="download-item" data-id="${escapeHtml(idStr)}" title="${t('download')}" aria-label="${t('download')}">${ICONS.download}</button>`
      : '';

    const adminBtns = isAdmin()
      ? `<button type="button" class="card-action-btn ${pinned ? 'pin-active' : ''}" data-action="pin-item" data-id="${escapeHtml(idStr)}" title="${t(pinned ? 'unpin' : 'pin')}" aria-label="${t(pinned ? 'unpin' : 'pin')}">${ICONS.pin}</button>
         <button type="button" class="card-action-btn" data-action="item-menu" data-id="${escapeHtml(idStr)}" title="${t('edit')}" aria-label="${t('edit')}">${ICONS.more}</button>`
      : '';

    return `
      <article class="lib-card" data-item-id="${escapeHtml(idStr)}">
        <${mainTag} class="lib-card-main" ${mainOpenAttrs}>
          <div class="card-visual">
            ${pinned ? `<span class="card-pin-mark" aria-label="${t('pin')}">${ICONS.pin}</span>` : ''}
            ${isSavedOffline ? `<span class="card-offline-mark" aria-label="${t('savedOffline')}">${ICONS.check}</span>` : ''}
            ${visualHtml}
          </div>
          <div class="card-body">
            <div class="card-title">${escapeHtml(item.title)}</div>
            <div class="card-meta">${metaParts.map((p) => `<span>${escapeHtml(p)}</span>`).join('<span aria-hidden="true">·</span>')}</div>
            ${folderPathHtml}
          </div>
        </${mainTag}>
        <div class="card-actions">
          <div class="card-actions-group">
            <button type="button" class="card-action-btn ${isFav ? 'fav-active' : ''}" data-action="toggle-fav" data-id="${escapeHtml(idStr)}" title="${t('favorites')}" aria-label="${t('favorites')}">${isFav ? ICONS.starFilled : ICONS.star}</button>
            ${offlineBtn}
            ${downloadBtn}
          </div>
          <div class="card-actions-group">
            <button type="button" class="card-action-btn" data-action="share-item" data-id="${escapeHtml(idStr)}" title="${t('share')}" aria-label="${t('share')}">${ICONS.share}</button>
            ${adminBtns}
          </div>
        </div>
      </article>
    `;
  }

  function renderHome() {
    renderBreadcrumbs();
    const container = document.getElementById('library-content');
    const searchBar = document.getElementById('search-status-bar');
    const searchClear = document.getElementById('search-clear-btn');

    searchClear.classList.toggle('hidden', !state.searchQuery);
    if (state.searchQuery) {
      searchBar.classList.remove('hidden');
      document.getElementById('search-status-text').textContent = `${t('searchResultsFor')} "${state.searchQuery}"`;
    } else {
      searchBar.classList.add('hidden');
    }

    if (state.loadingHome) {
      container.innerHTML = renderSkeletonGrid();
      return;
    }

    if (state.errorHome) {
      container.innerHTML = `
        <div class="state-card">
          <div class="state-icon">${ICONS.link}</div>
          <h3>${t('errorLoadTitle')}</h3>
          <p>${escapeHtml(state.errorHome || t('errorLoadDesc'))}</p>
          <button type="button" class="btn btn-primary" id="home-retry-btn">${t('retry')}</button>
        </div>
      `;
      document.getElementById('home-retry-btn').addEventListener('click', loadCurrentFolder);
      return;
    }

    const layoutClass = getEffectiveView() === 'list' ? 'items-list' : 'items-grid';
    const currentFolders = state.searchQuery
      ? []
      : sortEntries(
          state.folders.filter((f) => String(f.parentId || '') === String(state.currentFolderId || '')),
          true
        );
    const qLower = (state.searchQuery || '').trim().toLowerCase();
    const currentHomeSimFolders = (state.homeSimFolders || []).filter((f) => {
      if (qLower) {
        return (
          String(f.name || '').toLowerCase().includes(qLower) ||
          String(f.description || '').toLowerCase().includes(qLower)
        );
      }
      return String(f.parentId || '') === String(state.currentFolderId || '');
    });
    const currentHomeScriptFolders = (state.homeScriptFolders || []).filter((f) => {
      if (qLower) {
        return (
          String(f.name || '').toLowerCase().includes(qLower) ||
          String(f.description || '').toLowerCase().includes(qLower) ||
          String(f.kind || '').toLowerCase().includes(qLower)
        );
      }
      return String(f.parentId || '') === String(state.currentFolderId || '');
    });
    const currentItems = sortEntries(state.items, false);

    if (
      currentFolders.length === 0 &&
      currentHomeSimFolders.length === 0 &&
      currentHomeScriptFolders.length === 0 &&
      currentItems.length === 0
    ) {
      container.innerHTML = `
        <div class="state-card">
          <div class="state-icon">${state.searchQuery ? ICONS.file : ICONS.folder}</div>
          <h3>${t(state.searchQuery ? 'emptySearchTitle' : 'emptyFolderTitle')}</h3>
          <p>${t(state.searchQuery ? 'emptySearchDesc' : 'emptyFolderDesc')}</p>
        </div>
      `;
      return;
    }

    const renderHomeSimFolderCard = (folder) => {
      const serverLogoKey = `logo_hsf_${String(folder.id || '')}`;
      const rawLogo =
        typeof folder.logo === 'string'
          ? folder.logo
          : state.settings && Object.prototype.hasOwnProperty.call(state.settings, serverLogoKey)
            ? state.settings[serverLogoKey]
            : '';
      const customLogo = isValidLogoUrl(rawLogo) ? rawLogo.trim() : '';
      const visualHtml = customLogo
        ? `<img class="card-logo" src="${escapeHtml(customLogo)}" alt="${escapeHtml(folder.name)}" loading="lazy" />`
        : `<span class="type-icon-box type-sim-folder">${ICONS.simulation}</span>`;
      const adminActions = isAdmin()
        ? `<div class="card-actions">
             <div class="card-actions-group"></div>
             <div class="card-actions-group">
               <button type="button" class="card-action-btn" data-action="home-sim-folder-menu" data-id="${escapeHtml(folder.id)}" title="${t('edit')}" aria-label="${t('edit')}">${ICONS.more}</button>
             </div>
           </div>`
        : '';
      return `
        <article class="lib-card" data-home-sim-folder-id="${escapeHtml(folder.id)}">
          <button type="button" class="lib-card-main" data-open-home-sim-folder="${escapeHtml(folder.id)}">
            <div class="card-visual">
              ${visualHtml}
            </div>
            <div class="card-body">
              <div class="card-title">${escapeHtml(folder.name)}</div>
              <div class="card-meta">
                <span>${t('simFolderTag')}</span>
              </div>
            </div>
          </button>
          ${adminActions}
        </article>
      `;
    };

    const renderHomeScriptFolderCard = (folder) => {
      const serverLogoKey = `logo_hscf_${String(folder.id || '')}`;
      const rawLogo =
        typeof folder.logo === 'string'
          ? folder.logo
          : state.settings && Object.prototype.hasOwnProperty.call(state.settings, serverLogoKey)
            ? state.settings[serverLogoKey]
            : '';
      const customLogo = isValidLogoUrl(rawLogo) ? rawLogo.trim() : '';
      const kind = String(folder.kind || 'file');
      const kindIcon =
        kind === 'exam'
          ? ICONS.exam
          : kind === 'pdf'
            ? ICONS.pdf
            : kind === 'image'
              ? ICONS.image
              : kind === 'video'
                ? ICONS.video
                : ICONS.folder;
      const kindCls =
        kind === 'exam'
          ? 'type-exam-folder'
          : kind === 'pdf'
            ? 'type-pdf-folder'
            : kind === 'image'
              ? 'type-image-folder'
              : kind === 'video'
                ? 'type-video-folder'
                : 'type-file-folder';
      const kindTag =
        kind === 'exam'
          ? t('examFolderTag')
          : kind === 'pdf'
            ? t('pdfFolderTag')
            : kind === 'image'
              ? t('imageFolderTag')
              : kind === 'video'
                ? t('videoFolderTag')
                : t('fileFolderTag');
      const visualHtml = customLogo
        ? `<img class="card-logo" src="${escapeHtml(customLogo)}" alt="${escapeHtml(folder.name)}" loading="lazy" />`
        : `<span class="type-icon-box ${kindCls}">${kindIcon}</span>`;
      const adminActions = isAdmin()
        ? `<div class="card-actions">
             <div class="card-actions-group"></div>
             <div class="card-actions-group">
               <button type="button" class="card-action-btn" data-action="home-script-folder-menu" data-id="${escapeHtml(folder.id)}" title="${t('edit')}" aria-label="${t('edit')}">${ICONS.more}</button>
             </div>
           </div>`
        : '';
      return `
        <article class="lib-card" data-home-script-folder-id="${escapeHtml(folder.id)}">
          <button type="button" class="lib-card-main" data-open-home-script-folder="${escapeHtml(folder.id)}">
            <div class="card-visual">
              ${visualHtml}
            </div>
            <div class="card-body">
              <div class="card-title">${escapeHtml(folder.name)}</div>
              <div class="card-meta">
                <span>${kindTag}</span>
              </div>
            </div>
          </button>
          ${adminActions}
        </article>
      `;
    };

    let html = '';
    if (currentFolders.length > 0) {
      html += `<div class="group-heading"><span>${t('folders')}</span><span class="tabular-text">${currentFolders.length}</span></div>`;
      html += `<div class="${layoutClass}">${currentFolders.map(renderFolderCard).join('')}</div>`;
    }
    if (currentHomeSimFolders.length > 0) {
      html += `<div class="group-heading"><span>${t('homeSimFolders')}</span><span class="tabular-text">${currentHomeSimFolders.length}</span></div>`;
      html += `<div class="${layoutClass}">${currentHomeSimFolders.map(renderHomeSimFolderCard).join('')}</div>`;
    }
    if (currentHomeScriptFolders.length > 0) {
      html += `<div class="group-heading"><span>${t('homeScriptFolders')}</span><span class="tabular-text">${currentHomeScriptFolders.length}</span></div>`;
      html += `<div class="${layoutClass}">${currentHomeScriptFolders.map(renderHomeScriptFolderCard).join('')}</div>`;
    }
    if (currentItems.length > 0) {
      html += `<div class="group-heading"><span>${t('files')}</span><span class="tabular-text">${currentItems.length}</span></div>`;
      html += `<div class="${layoutClass}">${currentItems.map((it) => renderItemCard(it, Boolean(state.searchQuery))).join('')}</div>`;
    }

    container.innerHTML = html;
    hydrateLazyImageThumbnails(currentItems);
  }

  // Lazy-load image thumbnails from IndexedDB or getFile for uploaded images
  async function hydrateLazyImageThumbnails(itemsList) {
    const imgItems = itemsList.filter(
      (it) =>
        it.type === 'image' &&
        !getResolvedItemLogo(it) &&
        !state.thumbUrlCache.has(String(it.id)) &&
        (it.fileId || !it.url)
    );
    for (const item of imgItems.slice(0, 12)) {
      const idStr = String(item.id);
      try {
        const offlineRec = await OfflineDB.getFile(idStr);
        let blob = offlineRec && offlineRec.blob ? offlineRec.blob : null;
        if (!blob && navigator.onLine) {
          const res = await apiGet('getFile', { id: idStr }, { silent: true });
          if (res && res.data) {
            blob = base64ToBlob(res.data, res.mime || item.mime || 'image/jpeg');
          }
        }
        if (blob) {
          const objUrl = URL.createObjectURL(blob);
          state.thumbUrlCache.set(idStr, objUrl);
          const placeholder = document.querySelector(`[data-lazy-thumb="${CSS.escape(idStr)}"]`);
          if (placeholder && placeholder.parentElement) {
            const img = document.createElement('img');
            img.className = 'card-thumb';
            img.src = objUrl;
            img.alt = item.title || '';
            placeholder.replaceWith(img);
          }
        }
      } catch (e) {
        // Leave clean SVG icon fallback if thumbnail unavailable
      }
    }
  }

  function renderFavoritesTab() {
    const container = document.getElementById('favorites-content');
    if (state.loadingFavs && state.allItems.length === 0) {
      container.innerHTML = renderSkeletonGrid();
      return;
    }

    // Merge items from allItems, current items, and offlineRecords
    const itemPool = new Map();
    for (const it of state.items) itemPool.set(String(it.id), it);
    for (const it of state.allItems) itemPool.set(String(it.id), it);
    for (const rec of state.offlineRecords) {
      if (!itemPool.has(String(rec.id))) {
        itemPool.set(String(rec.id), rec);
      }
    }

    const favItems = state.favorites
      .map((id) => itemPool.get(String(id)))
      .filter(Boolean);

    if (favItems.length === 0) {
      container.innerHTML = `
        <div class="state-card">
          <div class="state-icon">${ICONS.star}</div>
          <h3>${t('emptyFavsTitle')}</h3>
          <p>${t('emptyFavsDesc')}</p>
        </div>
      `;
      return;
    }

    const layoutClass = getEffectiveView() === 'list' ? 'items-list' : 'items-grid';
    container.innerHTML = `<div class="${layoutClass}">${sortEntries(favItems, false)
      .map((it) => renderItemCard(it, true))
      .join('')}</div>`;
    hydrateLazyImageThumbnails(favItems);
  }

  async function renderOfflineTab() {
    await refreshOfflineIndex();
    await updateStorageDisplay();

    const container = document.getElementById('offline-content');
    if (state.offlineRecords.length === 0) {
      container.innerHTML = `
        <div class="state-card">
          <div class="state-icon">${ICONS.offlineSave}</div>
          <h3>${t('emptyOfflineTitle')}</h3>
          <p>${t('emptyOfflineDesc')}</p>
        </div>
      `;
      return;
    }

    const layoutClass = getEffectiveView() === 'list' ? 'items-list' : 'items-grid';
    container.innerHTML = `<div class="${layoutClass}">${state.offlineRecords
      .map((rec) => {
        const idStr = String(rec.id);
        const type = rec.type || 'file';
        const metaParts = [
          (t('typeLabels')[type] || type),
          rec.size ? formatBytes(rec.size) : (rec.blob ? formatBytes(rec.blob.size) : ''),
          rec.savedAt ? formatDateShort(rec.savedAt) : ''
        ].filter(Boolean);

        const customLogo = getResolvedItemLogo(rec);
        const offlineVisual = customLogo
          ? `<img class="card-logo" src="${escapeHtml(customLogo)}" alt="${escapeHtml(rec.title)}" loading="lazy" />`
          : `<span class="type-icon-box type-${escapeHtml(type)}">${ICONS[type] || ICONS.file}</span>`;

        return `
          <article class="lib-card" data-offline-id="${escapeHtml(idStr)}">
            <button type="button" class="lib-card-main" data-open-offline="${escapeHtml(idStr)}">
              <div class="card-visual">
                ${offlineVisual}
              </div>
              <div class="card-body">
                <div class="card-title">${escapeHtml(rec.title)}</div>
                <div class="card-meta">${metaParts.map((p) => `<span>${escapeHtml(p)}</span>`).join('<span aria-hidden="true">·</span>')}</div>
              </div>
            </button>
            <div class="card-actions">
              <div class="card-actions-group">
                <button type="button" class="card-action-btn" data-action="download-offline" data-id="${escapeHtml(idStr)}" title="${t('download')}" aria-label="${t('download')}">${ICONS.download}</button>
              </div>
              <div class="card-actions-group">
                <button type="button" class="card-action-btn" data-action="remove-offline" data-id="${escapeHtml(idStr)}" title="${t('removeOffline')}" aria-label="${t('removeOffline')}">${ICONS.trash}</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('')}</div>`;
  }

  async function updateStorageDisplay() {
    const numEl = document.getElementById('storage-numbers');
    const barEl = document.getElementById('storage-bar-fill');
    const noteEl = document.getElementById('storage-note');

    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      try {
        const est = await navigator.storage.estimate();
        const usage = est.usage || 0;
        const quota = est.quota || 0;
        const pct = quota > 0 ? Math.min(100, Math.max(2, Math.round((usage / quota) * 100))) : 0;
        numEl.textContent = quota > 0 ? `${formatBytes(usage)} / ${formatBytes(quota)}` : formatBytes(usage);
        barEl.style.width = `${pct}%`;
        noteEl.textContent = `${state.offlineRecords.length} ${t('files')}`;
        return;
      } catch (e) {}
    }
    numEl.textContent = '—';
    barEl.style.width = '0%';
    noteEl.textContent = t('storageUnavailable');
  }

  function renderProfileTab() {
    const container = document.getElementById('profile-content');
    const admin = isAdmin();
    const currentThemePref = state.themeOverride || 'auto';
    const currentView = getEffectiveView();
    const clockOn = isClockVisible();
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

    let html = '';

    // 1. Account / Admin Card
    if (admin && state.user) {
      const avatarHtml = state.user.photo
        ? `<img src="${escapeHtml(state.user.photo)}" alt="${escapeHtml(state.user.name || 'Admin')}" class="profile-avatar-lg" />`
        : `<div class="profile-avatar-lg">${escapeHtml((state.user.name || 'A').charAt(0).toUpperCase())}</div>`;

      html += `
        <div class="info-card">
          <div class="profile-hero">
            ${avatarHtml}
            <div style="min-width:0;flex:1;">
              <h2 class="profile-name">${escapeHtml(state.user.name || 'Admin')}</h2>
              <p class="profile-meta tabular-text">${escapeHtml(state.user.phone || '')} · ${escapeHtml(state.user.role || 'Admin')}</p>
            </div>
          </div>
          <div class="btn-row" style="margin-top:16px;">
            <button type="button" class="btn btn-secondary" id="btn-edit-profile">${t('editProfile')}</button>
            <button type="button" class="btn btn-secondary" id="btn-change-pw">${t('changePassword')}</button>
          </div>
          <button type="button" class="btn btn-danger btn-full" id="btn-admin-logout" style="margin-top:10px;">${t('logout')}</button>
        </div>

        <div class="info-card">
          <div class="info-card-title" style="margin-bottom:8px;">${t('adminTools')}</div>
          <div class="menu-list">
            <button type="button" class="menu-row-btn" id="btn-create-exam-tool">
              <span class="menu-row-left">${t('createExam')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-create-exam-folder-tool">
              <span class="menu-row-left">${t('createExamFolder')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-create-special-exam-tool">
              <span class="menu-row-left">${t('createSpecialExam')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-create-sim-tool">
              <span class="menu-row-left">${t('createSimulation')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-create-sim-folder-tool">
              <span class="menu-row-left">${t('createSimulationFolder')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-create-home-sim-folder-tool">
              <span class="menu-row-left">${t('homeSimFolder')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-create-home-script-folder-tool">
              <span class="menu-row-left">${t('homeScriptFolder')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-apps-script-codes-tool">
              <span class="menu-row-left">${t('appsScriptCodesTool')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-manage-notices">
              <span class="menu-row-left">${t('manageNotices')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-app-settings">
              <span class="menu-row-left">${t('appSettings')}</span>
              ${ICONS.chevronRight}
            </button>
            <button type="button" class="menu-row-btn" id="btn-manage-users">
              <span class="menu-row-left">${t('manageUsers')}</span>
              ${ICONS.chevronRight}
            </button>
          </div>
        </div>
      `;
    } else {
      html += `
        <div class="info-card">
          <h2 class="profile-name">${t('adminLoginTitle')}</h2>
          <p class="profile-meta" style="margin-top:4px;">${t('guestBrowseNote')}</p>
          <button type="button" class="btn btn-primary btn-full" id="btn-open-login" style="margin-top:16px;">${t('adminLoginTitle')}</button>
        </div>
      `;
    }

    // 2. PWA Install Prompt Card (when installable or iOS Safari & not standalone)
    if (!state.isStandalone && (state.deferredInstallPrompt || isIOS)) {
      html += `
        <div class="info-card">
          <div class="info-card-title">${t('installApp')}</div>
          <p class="info-card-note" style="margin-top:4px;margin-bottom:12px;">${t('installAppDesc')}</p>
          <button type="button" class="btn btn-primary btn-full" id="btn-pwa-install">${t('installApp')}</button>
        </div>
      `;
    }

    // 2b. Android APK Download Card (shown on web browsers, hidden inside native Capacitor APK)
    const isNativeCapacitor = !!(
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
    );
    if (!isNativeCapacitor) {
      html += `
        <div class="info-card">
          <div class="info-card-title">${t('downloadApkTitle')}</div>
          <p class="info-card-note" style="margin-top:4px;margin-bottom:12px;">${t('downloadApkDesc')}</p>
          <a href="./RDS-Library-v1.6.apk" download="RDS-Library-v1.6.apk" class="btn btn-primary btn-full" id="btn-download-apk" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;">
            ${ICONS.download}
            <span>${t('downloadApkBtn')}</span>
          </a>
        </div>
      `;
    }

    // 3. Preferences Card (Language, Theme, View, Clock, Server URL)
    html += `
      <div class="info-card">
        <div class="info-card-title" style="margin-bottom:12px;">${t('preferences')}</div>

        <div class="pref-row">
          <div class="pref-label">${t('language')}</div>
          <div class="segmented">
            <button type="button" class="seg-btn ${state.lang === 'bn' ? 'active' : ''}" data-set-lang="bn">বাংলা</button>
            <button type="button" class="seg-btn ${state.lang === 'en' ? 'active' : ''}" data-set-lang="en">English</button>
          </div>
        </div>

        <div class="pref-row">
          <div class="pref-label">${t('theme')}</div>
          <div class="segmented">
            <button type="button" class="seg-btn ${currentThemePref === 'auto' ? 'active' : ''}" data-set-theme="auto">${t('themeAuto')}</button>
            <button type="button" class="seg-btn ${currentThemePref === 'light' ? 'active' : ''}" data-set-theme="light">${t('themeLight')}</button>
            <button type="button" class="seg-btn ${currentThemePref === 'dark' ? 'active' : ''}" data-set-theme="dark">${t('themeDark')}</button>
          </div>
        </div>

        <div class="pref-row">
          <div class="pref-label">${t('viewMode')}</div>
          <div class="segmented">
            <button type="button" class="seg-btn ${currentView === 'grid' ? 'active' : ''}" data-set-view="grid">${t('gridView')}</button>
            <button type="button" class="seg-btn ${currentView === 'list' ? 'active' : ''}" data-set-view="list">${t('listView')}</button>
          </div>
        </div>

        <div class="pref-row">
          <div class="pref-label">${t('clockToggle')}</div>
          <div class="segmented">
            <button type="button" class="seg-btn ${clockOn ? 'active' : ''}" data-set-clock="true">${t('showClock')}</button>
            <button type="button" class="seg-btn ${!clockOn ? 'active' : ''}" data-set-clock="false">${t('hideClock')}</button>
          </div>
        </div>

        <div class="pref-row">
          <div>
            <div class="pref-label">${t('serverUrlSetting')}</div>
            <div class="pref-sub" style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(getApiUrl())}</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-edit-api-url">${t('edit')}</button>
        </div>
      </div>
    `;

    container.innerHTML = html;

    // Bind profile controls
    const loginBtn = document.getElementById('btn-open-login');
    if (loginBtn) loginBtn.addEventListener('click', openLoginSheet);

    const logoutBtn = document.getElementById('btn-admin-logout');
    if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);

    const editProfileBtn = document.getElementById('btn-edit-profile');
    if (editProfileBtn) editProfileBtn.addEventListener('click', openEditProfileSheet);

    const changePwBtn = document.getElementById('btn-change-pw');
    if (changePwBtn) changePwBtn.addEventListener('click', openChangePasswordSheet);

    const createExamBtn = document.getElementById('btn-create-exam-tool');
    if (createExamBtn) {
      createExamBtn.addEventListener('click', () => {
        switchTab('exams');
        window.dispatchEvent(new CustomEvent('lib:open-exam-creator'));
      });
    }

    const createExamFolderBtn = document.getElementById('btn-create-exam-folder-tool');
    if (createExamFolderBtn) {
      createExamFolderBtn.addEventListener('click', () => {
        switchTab('exams');
        window.dispatchEvent(new CustomEvent('lib:open-exam-folder'));
      });
    }

    const createSpecialExamBtn = document.getElementById('btn-create-special-exam-tool');
    if (createSpecialExamBtn) {
      createSpecialExamBtn.addEventListener('click', () => {
        switchTab('exams');
        window.dispatchEvent(new CustomEvent('lib:open-special-exam'));
      });
    }

    const createSimBtn = document.getElementById('btn-create-sim-tool');
    if (createSimBtn) {
      createSimBtn.addEventListener('click', () => {
        switchTab('simulations');
        window.dispatchEvent(new CustomEvent('lib:open-simulation-creator'));
      });
    }

    const createSimFolderBtn = document.getElementById('btn-create-sim-folder-tool');
    if (createSimFolderBtn) {
      createSimFolderBtn.addEventListener('click', () => {
        switchTab('simulations');
        window.dispatchEvent(new CustomEvent('lib:open-simulation-folder'));
      });
    }

    const createHomeSimFolderBtn = document.getElementById('btn-create-home-sim-folder-tool');
    if (createHomeSimFolderBtn) {
      createHomeSimFolderBtn.addEventListener('click', () => {
        openHomeSimFolderModal(null);
      });
    }

    const createHomeScriptFolderBtn = document.getElementById('btn-create-home-script-folder-tool');
    if (createHomeScriptFolderBtn) {
      createHomeScriptFolderBtn.addEventListener('click', () => {
        openHomeScriptFolderModal(null, 'pdf');
      });
    }

    const appsScriptCodesBtn = document.getElementById('btn-apps-script-codes-tool');
    if (appsScriptCodesBtn) {
      appsScriptCodesBtn.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('lib:open-apps-script-codes'));
      });
    }

    const noticesBtn = document.getElementById('btn-manage-notices');
    if (noticesBtn) noticesBtn.addEventListener('click', openManageNoticesSheet);

    const settingsBtn = document.getElementById('btn-app-settings');
    if (settingsBtn) settingsBtn.addEventListener('click', openAppSettingsSheet);

    const usersBtn = document.getElementById('btn-manage-users');
    if (usersBtn) usersBtn.addEventListener('click', openManageUsersSheet);

    const apiUrlBtn = document.getElementById('btn-edit-api-url');
    if (apiUrlBtn) apiUrlBtn.addEventListener('click', openApiUrlSheet);

    const installBtn = document.getElementById('btn-pwa-install');
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (state.deferredInstallPrompt) {
          await state.deferredInstallPrompt.prompt();
          const { outcome } = await state.deferredInstallPrompt.userChoice;
          if (outcome === 'accepted') {
            state.deferredInstallPrompt = null;
            renderProfileTab();
          }
        } else if (isIOS) {
          openSheet(
            t('iosInstallTitle'),
            `<div class="stack-form">
               <p>${t('iosInstallStep1')}</p>
               <p>${t('iosInstallStep2')}</p>
               <button type="button" class="btn btn-primary btn-full" id="ios-close-btn">${t('close')}</button>
             </div>`
          );
          document.getElementById('ios-close-btn').addEventListener('click', closeSheet);
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
   * 13. Item Actions: Open, Viewers (PDF, Image, Video, File), Download, Offline, Share
   * ------------------------------------------------------------------------ */
  function findItemById(id) {
    const idStr = String(id);
    return (
      state.items.find((i) => String(i.id) === idStr) ||
      state.allItems.find((i) => String(i.id) === idStr) ||
      state.offlineRecords.find((i) => String(i.id) === idStr) ||
      null
    );
  }

  function findFolderById(id) {
    const idStr = String(id);
    return state.folders.find((f) => String(f.id) === idStr) || null;
  }

  async function resolveItemBlob(item) {
    const idStr = String(item.id);
    const offline = await OfflineDB.getFile(idStr);
    if (offline && offline.blob) {
      return { blob: offline.blob, mime: offline.mime || item.mime, title: offline.title || item.title };
    }
    const res = await apiGet('getFile', { id: idStr });
    const mime = res.mime || item.mime || 'application/octet-stream';
    const blob = base64ToBlob(res.data, mime);
    return { blob, mime, title: item.title, base64: res.data };
  }

  async function openItem(item, fromOffline = false) {
    if (!item) return;
    const type = item.type || 'file';

    if (isLinkType(type) && item.url) {
      const a = document.createElement('a');
      a.href = item.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }

    if (type === 'pdf') {
      await openPdfViewer(item, fromOffline);
      return;
    }

    if (type === 'image') {
      await openImageViewer(item, fromOffline);
      return;
    }

    if (type === 'video') {
      await openVideoViewer(item, fromOffline);
      return;
    }

    openFileDetailsSheet(item, fromOffline);
  }

  async function downloadItem(item, fromOffline = false) {
    if (!item || isLinkType(item.type)) return;
    try {
      showToast(t('downloadStarted'));
      let blob;
      if (fromOffline) {
        const rec = await OfflineDB.getFile(String(item.id));
        blob = rec && rec.blob;
      } else {
        const res = await resolveItemBlob(item);
        blob = res.blob;
      }
      if (!blob) {
        if (item.url) {
          const a = document.createElement('a');
          a.href = item.url;
          a.download = item.title || 'download';
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.click();
          return;
        }
        throw new Error('File unavailable');
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.title || 'download';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      showToast(err.message || t('errorLoadTitle'), 'error');
    }
  }

  async function toggleOfflineSave(item) {
    if (!item || isLinkType(item.type)) return;
    const idStr = String(item.id);
    if (state.offlineIds.has(idStr)) {
      await OfflineDB.deleteFile(idStr);
      await refreshOfflineIndex();
      showToast(t('offlineRemovedToast'));
      renderHome();
      if (state.activeTab === 'favorites') renderFavoritesTab();
      if (state.activeTab === 'offline') renderOfflineTab();
      return;
    }

    try {
      showToast(t('loadingText'));
      const res = await apiGet('getFile', { id: idStr });
      const mime = res.mime || item.mime || 'application/octet-stream';
      const blob = base64ToBlob(res.data, mime);
      await OfflineDB.putFile({
        id: idStr,
        title: item.title,
        type: item.type || 'file',
        mime,
        size: item.size || blob.size,
        folderId: item.folderId || '',
        logo: getResolvedItemLogo(item),
        savedAt: Date.now(),
        blob
      });
      await refreshOfflineIndex();
      showToast(t('offlineSavedToast'), 'success');
      renderHome();
      if (state.activeTab === 'favorites') renderFavoritesTab();
      if (state.activeTab === 'offline') renderOfflineTab();
    } catch (err) {
      showToast(err.message || t('errorLoadTitle'), 'error');
    }
  }

  function toggleFavorite(itemId) {
    const idStr = String(itemId);
    const idx = state.favorites.indexOf(idStr);
    if (idx >= 0) {
      state.favorites.splice(idx, 1);
    } else {
      state.favorites.unshift(idStr);
    }
    localStorage.setItem(LS_KEYS.FAVS, JSON.stringify(state.favorites));
    renderHome();
    if (state.activeTab === 'favorites') renderFavoritesTab();
  }

  async function shareItem(item) {
    if (!item) return;
    const shareUrl = isLinkType(item.type) && item.url
      ? item.url
      : `${window.location.origin}${window.location.pathname}?item=${encodeURIComponent(item.id)}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: item.title,
          text: item.title,
          url: shareUrl
        });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(t('copiedLink'), 'success');
    } catch (e) {
      showToast(shareUrl);
    }
  }

  /* ------------------------------------------------------------------------
   * Shared Viewer Full-Screen Helper
   * ------------------------------------------------------------------------ */
  function setViewerFullscreen(overlay, enable) {
    if (!overlay) return;
    const next = typeof enable === 'boolean' ? enable : !overlay.classList.contains('is-fullscreen');
    overlay.classList.toggle('is-fullscreen', next);

    if (next) {
      const req = overlay.requestFullscreen || overlay.webkitRequestFullscreen;
      if (typeof req === 'function') {
        try {
          const p = req.call(overlay);
          if (p && typeof p.then === 'function') {
            p.then(() => { overlay._nativeFs = true; }).catch(() => { overlay._nativeFs = false; });
          } else {
            overlay._nativeFs = true;
          }
        } catch (_) {
          overlay._nativeFs = false;
        }
      }
    } else {
      overlay._nativeFs = false;
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl === overlay) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (typeof exit === 'function') {
          try {
            const p = exit.call(document);
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_) {}
        }
      }
    }

    if (overlay.id === 'pdf-viewer' && pdfState.doc) {
      requestAnimationFrame(() => {
        if (pdfState.isFitWidth) {
          renderPdfPage();
        }
        updatePdfControlsUi();
      });
    } else if (overlay.id === 'image-viewer') {
      requestAnimationFrame(() => {
        applyImageTransform(false);
      });
    }
  }

  function handleNativeFullscreenChange() {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) return;
    document.querySelectorAll('.viewer-overlay.is-fullscreen').forEach((overlay) => {
      if (overlay._nativeFs) {
        overlay._nativeFs = false;
        setViewerFullscreen(overlay, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
   * 14. Full-Screen PDF Viewer (PDF.js + Pinch-Zoom + Fit Width + Pan)
   * ------------------------------------------------------------------------ */
  const pdfState = {
    item: null,
    fromOffline: false,
    doc: null,
    pageNum: 1,
    totalPages: 1,
    scale: 1,
    fitScale: 1,
    isFitWidth: true,
    renderTask: null,
    renderSeq: 0,
    blobUrl: null
  };

  function computePdfFitScale(page) {
    const stage = document.getElementById('pdf-stage');
    const stageW = (stage && stage.clientWidth) ? stage.clientWidth : window.innerWidth;
    const availW = Math.max(240, stageW - 24);
    const unscaled = page.getViewport({ scale: 1 });
    const rawFit = availW / (unscaled.width || 600);
    const maxInitial = window.innerWidth >= 900 ? 1.45 : 2.5;
    return Math.max(0.35, Math.min(maxInitial, +rawFit.toFixed(3)));
  }

  function updatePdfZoomBadge(scaleValue) {
    const base = pdfState.fitScale || 1;
    const pct = Math.round(((scaleValue || pdfState.scale) / base) * 100);
    const el = document.getElementById('pdf-zoom-info');
    if (el) el.textContent = `${pct}%`;
  }

  function updatePdfControlsUi() {
    const pageText = `${pdfState.pageNum} / ${pdfState.totalPages}`;
    const pageInfoEl = document.getElementById('pdf-page-info');
    const fsPageInfoEl = document.getElementById('pdf-fs-page-info');
    const fsPagerEl = document.getElementById('pdf-fs-pager');

    if (pageInfoEl) pageInfoEl.textContent = pageText;
    if (fsPageInfoEl) fsPageInfoEl.textContent = pageText;
    if (fsPagerEl) {
      fsPagerEl.classList.toggle('hidden', !pdfState.doc || pdfState.totalPages <= 1);
    }

    const atStart = pdfState.pageNum <= 1;
    const atEnd = pdfState.pageNum >= pdfState.totalPages;
    ['pdf-prev-btn', 'pdf-fs-prev-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.disabled = atStart;
    });
    ['pdf-next-btn', 'pdf-fs-next-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.disabled = atEnd;
    });
    updatePdfZoomBadge();
  }

  async function openPdfViewer(item, fromOffline = false) {
    const overlay = document.getElementById('pdf-viewer');
    const titleEl = document.getElementById('pdf-viewer-title');
    const loadingEl = document.getElementById('pdf-loading');
    const wrapEl = document.getElementById('pdf-canvas-wrap');
    const canvasEl = document.getElementById('pdf-canvas');
    const iframeEl = document.getElementById('pdf-iframe');
    const controlsEl = document.getElementById('pdf-controls');
    const stageEl = document.getElementById('pdf-stage');

    pdfState.item = item;
    pdfState.fromOffline = fromOffline;
    pdfState.doc = null;
    pdfState.pageNum = 1;
    pdfState.scale = 1;
    pdfState.fitScale = 1;
    pdfState.isFitWidth = true;
    pdfState.renderSeq++;
    if (pdfState.renderTask) {
      try { pdfState.renderTask.cancel(); } catch (_) {}
      pdfState.renderTask = null;
    }

    canvasEl.style.transform = '';
    overlay.classList.remove('is-fullscreen');
    overlay._nativeFs = false;
    titleEl.textContent = item.title || 'Document.pdf';
    wrapEl.classList.add('hidden');
    iframeEl.classList.add('hidden');
    controlsEl.classList.remove('hidden');
    loadingEl.classList.remove('hidden');
    overlay.classList.remove('hidden');
    if (stageEl) {
      stageEl.scrollLeft = 0;
      stageEl.scrollTop = 0;
    }

    try {
      let bytes = null;
      let blob = null;
      const offline = await OfflineDB.getFile(String(item.id));
      if (offline && offline.blob) {
        blob = offline.blob;
        bytes = new Uint8Array(await blob.arrayBuffer());
      } else {
        const res = await apiGet('getFile', { id: String(item.id) });
        bytes = base64ToUint8Array(res.data);
        blob = new Blob([bytes], { type: res.mime || 'application/pdf' });
      }

      if (pdfState.blobUrl) URL.revokeObjectURL(pdfState.blobUrl);
      pdfState.blobUrl = URL.createObjectURL(blob);

      if (!window.pdfjsLib) {
        await new Promise((resolve) => {
          const existing = document.querySelector('script[src*="pdf.min.js"]');
          const done = () => resolve();
          if (existing) {
            existing.addEventListener('load', done, { once: true });
            existing.addEventListener('error', done, { once: true });
          } else {
            const s = document.createElement('script');
            s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
            s.async = true;
            s.onload = done;
            s.onerror = done;
            document.head.appendChild(s);
          }
          setTimeout(done, 6000);
        });
      }

      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;
        const loadingTask = window.pdfjsLib.getDocument({ data: bytes });
        pdfState.doc = await loadingTask.promise;
        pdfState.totalPages = pdfState.doc.numPages;
        wrapEl.classList.remove('hidden');
        loadingEl.classList.add('hidden');
        await renderPdfPage({ resetScroll: true });
      } else {
        throw new Error('PDF.js unavailable');
      }
    } catch (err) {
      // Fallback to iframe viewer if PDF.js fails to load or fails to parse
      loadingEl.classList.add('hidden');
      controlsEl.classList.add('hidden');
      wrapEl.classList.add('hidden');
      const fallbackUrl = pdfState.blobUrl || item.url;
      if (fallbackUrl) {
        iframeEl.src = fallbackUrl;
        iframeEl.classList.remove('hidden');
      } else {
        closePdfViewer();
        showToast(err.message || t('errorLoadTitle'), 'error');
      }
    }
  }

  async function renderPdfPage(options = {}) {
    if (!pdfState.doc) return;
    const seq = ++pdfState.renderSeq;
    if (pdfState.renderTask) {
      try { pdfState.renderTask.cancel(); } catch (_) {}
      pdfState.renderTask = null;
    }

    const page = await pdfState.doc.getPage(pdfState.pageNum);
    if (seq !== pdfState.renderSeq) return;

    pdfState.fitScale = computePdfFitScale(page);
    if (pdfState.isFitWidth) {
      pdfState.scale = pdfState.fitScale;
    }

    const viewport = page.getViewport({ scale: pdfState.scale });
    const canvas = document.getElementById('pdf-canvas');
    const stage = document.getElementById('pdf-stage');
    const ctx = canvas.getContext('2d');
    const maxDim = Math.max(viewport.width, viewport.height, 1);
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, 3600 / maxDim));

    canvas.style.transform = '';
    canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
    canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    if (options.resetScroll && stage) {
      stage.scrollLeft = 0;
      stage.scrollTop = 0;
    } else if (typeof options.scrollLeft === 'number' && stage) {
      stage.scrollLeft = Math.max(0, options.scrollLeft);
      stage.scrollTop = Math.max(0, options.scrollTop || 0);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const task = page.render({ canvasContext: ctx, viewport });
    pdfState.renderTask = task;

    try {
      await task.promise;
    } catch (err) {
      if (err && err.name === 'RenderingCancelledException') return;
      throw err;
    } finally {
      if (pdfState.renderTask === task) {
        pdfState.renderTask = null;
      }
    }

    if (seq !== pdfState.renderSeq) return;
    updatePdfControlsUi();
  }

  function closePdfViewer() {
    const overlay = document.getElementById('pdf-viewer');
    setViewerFullscreen(overlay, false);
    overlay.classList.add('hidden');
    document.getElementById('pdf-iframe').src = 'about:blank';
    document.getElementById('pdf-canvas').style.transform = '';
    if (pdfState.renderTask) {
      try { pdfState.renderTask.cancel(); } catch (_) {}
      pdfState.renderTask = null;
    }
    pdfState.renderSeq++;
    if (pdfState.blobUrl) {
      URL.revokeObjectURL(pdfState.blobUrl);
      pdfState.blobUrl = null;
    }
    pdfState.doc = null;
  }

  function resetPdfToFitWidth() {
    if (!pdfState.doc) return;
    pdfState.isFitWidth = true;
    pdfState.scale = pdfState.fitScale;
    renderPdfPage({ resetScroll: true });
  }

  function stepPdfZoom(factorDelta) {
    if (!pdfState.doc) return;
    const base = pdfState.fitScale || 1;
    const minScale = Math.max(0.25, +(base * 0.6).toFixed(3));
    const maxScale = Math.max(3.5, +(base * 4.5).toFixed(3));
    const stage = document.getElementById('pdf-stage');
    const prevScale = pdfState.scale;
    const nextScale = Math.max(minScale, Math.min(maxScale, +(prevScale + factorDelta * base).toFixed(3)));
    if (Math.abs(nextScale - prevScale) < 0.005) return;

    const ratio = nextScale / prevScale;
    let targetScrollLeft = 0;
    let targetScrollTop = 0;
    if (stage) {
      const centerX = stage.scrollLeft + stage.clientWidth / 2;
      const centerY = stage.scrollTop + stage.clientHeight / 2;
      targetScrollLeft = Math.max(0, centerX * ratio - stage.clientWidth / 2);
      targetScrollTop = Math.max(0, centerY * ratio - stage.clientHeight / 2);
    }

    pdfState.isFitWidth = Math.abs(nextScale - base) < 0.02;
    pdfState.scale = nextScale;
    renderPdfPage({ scrollLeft: targetScrollLeft, scrollTop: targetScrollTop });
  }

  function bindPdfGestures() {
    const stage = document.getElementById('pdf-stage');
    const canvas = document.getElementById('pdf-canvas');
    const wrap = document.getElementById('pdf-canvas-wrap');
    if (!stage || !canvas || !wrap) return;

    let pinchActive = false;
    let startDist = 0;
    let startScale = 1;
    let targetScale = 1;
    let startMidX = 0;
    let startMidY = 0;
    let lastMidX = 0;
    let lastMidY = 0;
    let anchorX = 0;
    let anchorY = 0;

    // Double-tap tracking
    let tapStartX = 0;
    let tapStartY = 0;
    let tapStartTime = 0;
    let tapMoved = false;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    // Desktop mouse drag-to-pan tracking
    let mouseDragging = false;
    let mouseStartX = 0;
    let mouseStartY = 0;
    let mouseScrollLeft = 0;
    let mouseScrollTop = 0;

    function getTouchMetrics(t0, t1) {
      const rect = stage.getBoundingClientRect();
      const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      const midX = ((t0.clientX + t1.clientX) / 2) - rect.left;
      const midY = ((t0.clientY + t1.clientY) / 2) - rect.top;
      return { dist, midX, midY, rect };
    }

    function commitPinchZoom() {
      if (!pinchActive) return;
      pinchActive = false;
      const prevScale = pdfState.scale || 1;
      const ratio = targetScale / prevScale;

      if (Math.abs(targetScale - prevScale) < 0.015) {
        canvas.style.transform = '';
        updatePdfZoomBadge(pdfState.scale);
        return;
      }

      const newW = Math.floor(canvas.offsetWidth * ratio);
      const newH = Math.floor(canvas.offsetHeight * ratio);
      const newCanvasLeft = Math.max(12, (stage.clientWidth - newW) / 2);
      const newCanvasTop = 12;

      const targetScrollLeft = Math.max(0, newCanvasLeft + anchorX * ratio - lastMidX);
      const targetScrollTop = Math.max(0, newCanvasTop + anchorY * ratio - lastMidY);

      canvas.style.transform = '';
      canvas.style.width = `${newW}px`;
      canvas.style.height = `${newH}px`;
      stage.scrollLeft = targetScrollLeft;
      stage.scrollTop = targetScrollTop;

      pdfState.scale = targetScale;
      pdfState.isFitWidth = Math.abs(targetScale - (pdfState.fitScale || 1)) < 0.02;
      renderPdfPage({ scrollLeft: targetScrollLeft, scrollTop: targetScrollTop });
    }

    stage.addEventListener(
      'touchstart',
      (e) => {
        if (wrap.classList.contains('hidden') || !pdfState.doc) return;
        if (e.touches.length === 2) {
          tapMoved = true;
          const { dist, midX, midY, rect } = getTouchMetrics(e.touches[0], e.touches[1]);
          if (dist < 10) return;
          const canvasRect = canvas.getBoundingClientRect();
          pinchActive = true;
          startDist = dist;
          startScale = pdfState.scale;
          targetScale = pdfState.scale;
          startMidX = midX;
          startMidY = midY;
          lastMidX = midX;
          lastMidY = midY;
          anchorX = midX - (canvasRect.left - rect.left);
          anchorY = midY - (canvasRect.top - rect.top);
        } else if (e.touches.length === 1 && !pinchActive) {
          tapStartX = e.touches[0].clientX;
          tapStartY = e.touches[0].clientY;
          tapStartTime = Date.now();
          tapMoved = false;
        }
      },
      { passive: true }
    );

    stage.addEventListener(
      'touchmove',
      (e) => {
        if (wrap.classList.contains('hidden') || !pdfState.doc) return;
        if (e.touches.length === 2) {
          e.preventDefault();
          const { dist, midX, midY, rect } = getTouchMetrics(e.touches[0], e.touches[1]);
          if (!pinchActive) {
            if (dist < 10) return;
            const canvasRect = canvas.getBoundingClientRect();
            pinchActive = true;
            startDist = dist;
            startScale = pdfState.scale;
            startMidX = midX;
            startMidY = midY;
            anchorX = midX - (canvasRect.left - rect.left);
            anchorY = midY - (canvasRect.top - rect.top);
          }

          const base = pdfState.fitScale || 1;
          const minScale = Math.max(0.25, +(base * 0.6).toFixed(3));
          const maxScale = Math.max(3.5, +(base * 4.5).toFixed(3));
          targetScale = Math.max(minScale, Math.min(maxScale, +(startScale * (dist / (startDist || 1))).toFixed(3)));
          lastMidX = midX;
          lastMidY = midY;

          const ratio = targetScale / (pdfState.scale || 1);
          const tx = anchorX * (1 - ratio) + (midX - startMidX);
          const ty = anchorY * (1 - ratio) + (midY - startMidY);
          canvas.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${ratio.toFixed(4)})`;
          updatePdfZoomBadge(targetScale);
        } else if (e.touches.length === 1 && !pinchActive) {
          const dx = Math.abs(e.touches[0].clientX - tapStartX);
          const dy = Math.abs(e.touches[0].clientY - tapStartY);
          if (dx > 10 || dy > 10) tapMoved = true;
        }
      },
      { passive: false }
    );

    stage.addEventListener('touchend', (e) => {
      if (pinchActive && e.touches.length < 2) {
        commitPinchZoom();
        return;
      }
      if (!pinchActive && !tapMoved && e.touches.length === 0 && e.changedTouches.length === 1) {
        const now = Date.now();
        if (now - tapStartTime < 260) {
          const touch = e.changedTouches[0];
          const dt = now - lastTapTime;
          const distFromLast = Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY);
          if (dt > 0 && dt < 300 && distFromLast < 42) {
            lastTapTime = 0;
            // Double-tap toggles between Fit Width and 2x zoom anchored at tapped point
            const base = pdfState.fitScale || 1;
            const stageRect = stage.getBoundingClientRect();
            const canvasRect = canvas.getBoundingClientRect();
            const tapMidX = touch.clientX - stageRect.left;
            const tapMidY = touch.clientY - stageRect.top;
            const tapAnchorX = tapMidX - (canvasRect.left - stageRect.left);
            const tapAnchorY = tapMidY - (canvasRect.top - stageRect.top);

            if (pdfState.scale > base * 1.15) {
              resetPdfToFitWidth();
            } else {
              const maxScale = Math.max(3.5, +(base * 4.5).toFixed(3));
              const zoomScale = Math.min(maxScale, +(base * 2.0).toFixed(3));
              const ratio = zoomScale / (pdfState.scale || 1);
              const newW = Math.floor(canvas.offsetWidth * ratio);
              const newLeft = Math.max(12, (stage.clientWidth - newW) / 2);
              const sl = Math.max(0, newLeft + tapAnchorX * ratio - tapMidX);
              const st = Math.max(0, 12 + tapAnchorY * ratio - tapMidY);
              pdfState.isFitWidth = false;
              pdfState.scale = zoomScale;
              renderPdfPage({ scrollLeft: sl, scrollTop: st });
            }
          } else {
            lastTapTime = now;
            lastTapX = touch.clientX;
            lastTapY = touch.clientY;
          }
        }
      }
    });

    stage.addEventListener('touchcancel', () => {
      if (pinchActive) commitPinchZoom();
    });

    // Desktop drag-to-pan on PDF canvas
    stage.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || wrap.classList.contains('hidden') || !pdfState.doc) return;
      if (stage.scrollWidth <= stage.clientWidth && stage.scrollHeight <= stage.clientHeight) return;
      mouseDragging = true;
      mouseStartX = e.clientX;
      mouseStartY = e.clientY;
      mouseScrollLeft = stage.scrollLeft;
      mouseScrollTop = stage.scrollTop;
      stage.style.cursor = 'grabbing';
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!mouseDragging) return;
      stage.scrollLeft = mouseScrollLeft - (e.clientX - mouseStartX);
      stage.scrollTop = mouseScrollTop - (e.clientY - mouseStartY);
    });

    window.addEventListener('mouseup', () => {
      if (!mouseDragging) return;
      mouseDragging = false;
      stage.style.cursor = '';
    });

    // Refit cleanly on screen rotation / resize if currently fit-to-width
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      const overlay = document.getElementById('pdf-viewer');
      if (!overlay || overlay.classList.contains('hidden') || !pdfState.doc) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (pdfState.isFitWidth) {
          renderPdfPage();
        }
      }, 150);
    });
  }

  /* ------------------------------------------------------------------------
   * 15. Full-Screen Image Viewer (Pinch-Zoom + Clamped Pan + Swipe)
   * ------------------------------------------------------------------------ */
  const imgState = {
    list: [],
    index: 0,
    fromOffline: false,
    scale: 1,
    panX: 0,
    panY: 0,
    blobUrl: null
  };

  function clampImagePan(scale, panX, panY) {
    const imgEl = document.getElementById('img-preview-el');
    const stage = document.getElementById('img-stage');
    if (!imgEl || !stage || scale <= 1.01) {
      return { panX: 0, panY: 0 };
    }
    const baseW = imgEl.clientWidth || stage.clientWidth;
    const baseH = imgEl.clientHeight || stage.clientHeight;
    const maxX = Math.max(0, (baseW * scale - stage.clientWidth) / 2);
    const maxY = Math.max(0, (baseH * scale - stage.clientHeight) / 2);
    return {
      panX: Math.max(-maxX, Math.min(maxX, panX)),
      panY: Math.max(-maxY, Math.min(maxY, panY))
    };
  }

  async function openImageViewer(item, fromOffline = false) {
    const overlay = document.getElementById('image-viewer');
    const pool = fromOffline
      ? state.offlineRecords.filter((r) => r.type === 'image')
      : state.items.filter((it) => it.type === 'image');
    imgState.list = pool.length > 0 ? pool : [item];
    imgState.index = Math.max(
      0,
      imgState.list.findIndex((it) => String(it.id) === String(item.id))
    );
    imgState.fromOffline = fromOffline;
    overlay.classList.remove('is-fullscreen');
    overlay._nativeFs = false;
    overlay.classList.remove('hidden');
    await loadCurrentViewerImage();
  }

  async function loadCurrentViewerImage() {
    const current = imgState.list[imgState.index];
    if (!current) return;
    const imgEl = document.getElementById('img-preview-el');
    const loadingEl = document.getElementById('img-loading');
    const titleEl = document.getElementById('img-viewer-title');
    const counterEl = document.getElementById('img-counter');

    imgState.scale = 1;
    imgState.panX = 0;
    imgState.panY = 0;
    applyImageTransform(false);

    titleEl.textContent = current.title || 'Image';
    counterEl.textContent = `${imgState.index + 1} / ${imgState.list.length}`;
    document.getElementById('img-prev-btn').classList.toggle('hidden', imgState.list.length <= 1);
    document.getElementById('img-next-btn').classList.toggle('hidden', imgState.list.length <= 1);

    loadingEl.classList.remove('hidden');
    if (imgState.blobUrl) {
      URL.revokeObjectURL(imgState.blobUrl);
      imgState.blobUrl = null;
    }

    try {
      const idStr = String(current.id);
      if (current.url && !current.fileId && !imgState.fromOffline) {
        imgEl.src = current.url;
      } else if (state.thumbUrlCache.has(idStr)) {
        imgEl.src = state.thumbUrlCache.get(idStr);
      } else {
        const { blob } = await resolveItemBlob(current);
        imgState.blobUrl = URL.createObjectURL(blob);
        imgEl.src = imgState.blobUrl;
      }
    } catch (err) {
      if (current.url) {
        imgEl.src = current.url;
      } else {
        showToast(err.message || t('errorLoadTitle'), 'error');
      }
    } finally {
      loadingEl.classList.add('hidden');
    }
  }

  function applyImageTransform(animate = false) {
    const imgEl = document.getElementById('img-preview-el');
    const clamped = clampImagePan(imgState.scale, imgState.panX, imgState.panY);
    imgState.panX = clamped.panX;
    imgState.panY = clamped.panY;

    imgEl.classList.toggle('is-interacting', !animate);
    imgEl.style.transform = `translate3d(${imgState.panX}px, ${imgState.panY}px, 0) scale(${imgState.scale})`;
    const resetBtn = document.getElementById('img-zoom-reset');
    if (resetBtn) {
      const rounded = Math.round(imgState.scale * 10) / 10;
      resetBtn.textContent = `${rounded}x`;
    }
  }

  function stepViewerImage(delta) {
    if (imgState.list.length <= 1) return;
    imgState.index = (imgState.index + delta + imgState.list.length) % imgState.list.length;
    loadCurrentViewerImage();
  }

  function closeImageViewer() {
    const overlay = document.getElementById('image-viewer');
    setViewerFullscreen(overlay, false);
    overlay.classList.add('hidden');
    document.getElementById('img-preview-el').removeAttribute('src');
    if (imgState.blobUrl) {
      URL.revokeObjectURL(imgState.blobUrl);
      imgState.blobUrl = null;
    }
  }

  function bindImageGestures() {
    const stage = document.getElementById('img-stage');
    const imgEl = document.getElementById('img-preview-el');
    let startDist = 0;
    let startScale = 1;
    let startMidOffsetX = 0;
    let startMidOffsetY = 0;
    let startX = 0;
    let startY = 0;
    let startPanX = 0;
    let startPanY = 0;
    let swipeStartX = 0;
    let isSwiping = false;
    let wasPinching = false;
    let lastTap = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let tapStartTime = 0;
    let tapMoved = false;

    // Desktop mouse pan
    let mouseDragging = false;
    let mouseStartX = 0;
    let mouseStartY = 0;

    function getFocalOffsets(t0, t1) {
      const rect = stage.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const mx = (t0.clientX + t1.clientX) / 2;
      const my = (t0.clientY + t1.clientY) / 2;
      return {
        dist: Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY),
        fx: mx - cx,
        fy: my - cy
      };
    }

    imgEl.addEventListener('load', () => applyImageTransform(false));

    stage.addEventListener(
      'touchstart',
      (e) => {
        if (e.target && e.target.closest && e.target.closest('.img-nav-arrow')) return;
        if (e.touches.length === 2) {
          isSwiping = false;
          wasPinching = true;
          tapMoved = true;
          const m = getFocalOffsets(e.touches[0], e.touches[1]);
          startDist = m.dist || 1;
          startScale = imgState.scale;
          startMidOffsetX = m.fx;
          startMidOffsetY = m.fy;
          startPanX = imgState.panX;
          startPanY = imgState.panY;
        } else if (e.touches.length === 1) {
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          startPanX = imgState.panX;
          startPanY = imgState.panY;
          swipeStartX = startX;
          tapStartTime = Date.now();
          tapMoved = false;
          isSwiping = !wasPinching && imgState.scale <= 1.04;
        }
      },
      { passive: true }
    );

    stage.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2) {
          e.preventDefault();
          wasPinching = true;
          const m = getFocalOffsets(e.touches[0], e.touches[1]);
          const nextScale = Math.max(1, Math.min(4.5, startScale * (m.dist / (startDist || 1))));
          const ratio = nextScale / (startScale || 1);
          imgState.scale = nextScale;
          imgState.panX = m.fx - (startMidOffsetX - startPanX) * ratio;
          imgState.panY = m.fy - (startMidOffsetY - startPanY) * ratio;
          applyImageTransform(false);
        } else if (e.touches.length === 1) {
          const dx = e.touches[0].clientX - startX;
          const dy = e.touches[0].clientY - startY;
          if (Math.abs(dx) > 8 || Math.abs(dy) > 8) tapMoved = true;
          if (imgState.scale > 1.04) {
            e.preventDefault();
            imgState.panX = startPanX + dx;
            imgState.panY = startPanY + dy;
            applyImageTransform(false);
          }
        }
      },
      { passive: false }
    );

    stage.addEventListener('touchend', (e) => {
      if (e.touches.length === 1) {
        // Transitioned from 2 fingers down to 1 finger: re-anchor cleanly to avoid jump
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startPanX = imgState.panX;
        startPanY = imgState.panY;
        isSwiping = false;
        return;
      }

      if (e.touches.length === 0) {
        if (!wasPinching && !tapMoved && e.changedTouches.length === 1 && Date.now() - tapStartTime < 260) {
          const touch = e.changedTouches[0];
          const now = Date.now();
          if (now - lastTap < 280 && Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY) < 42) {
            lastTap = 0;
            if (imgState.scale > 1.2) {
              imgState.scale = 1;
              imgState.panX = 0;
              imgState.panY = 0;
            } else {
              const rect = stage.getBoundingClientRect();
              const fx = touch.clientX - (rect.left + rect.width / 2);
              const fy = touch.clientY - (rect.top + rect.height / 2);
              const targetScale = 2.4;
              const ratio = targetScale / (imgState.scale || 1);
              imgState.scale = targetScale;
              imgState.panX = -(fx - imgState.panX) * (ratio - 1);
              imgState.panY = -(fy - imgState.panY) * (ratio - 1);
            }
            applyImageTransform(true);
            wasPinching = false;
            isSwiping = false;
            return;
          }
          lastTap = now;
          lastTapX = touch.clientX;
          lastTapY = touch.clientY;
        }

        if (isSwiping && !wasPinching && e.changedTouches.length === 1) {
          const dx = e.changedTouches[0].clientX - swipeStartX;
          if (Math.abs(dx) > 55) {
            stepViewerImage(dx < 0 ? 1 : -1);
          }
        }
        if (imgState.scale <= 1.02) {
          imgState.scale = 1;
          imgState.panX = 0;
          imgState.panY = 0;
          applyImageTransform(true);
        }
        wasPinching = false;
        isSwiping = false;
      }
    });

    stage.addEventListener('touchcancel', () => {
      wasPinching = false;
      isSwiping = false;
    });

    // Desktop mouse pan & wheel zoom
    stage.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || imgState.scale <= 1.04) return;
      if (e.target && e.target.closest && e.target.closest('.img-nav-arrow')) return;
      mouseDragging = true;
      mouseStartX = e.clientX;
      mouseStartY = e.clientY;
      startPanX = imgState.panX;
      startPanY = imgState.panY;
      stage.style.cursor = 'grabbing';
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!mouseDragging) return;
      imgState.panX = startPanX + (e.clientX - mouseStartX);
      imgState.panY = startPanY + (e.clientY - mouseStartY);
      applyImageTransform(false);
    });

    window.addEventListener('mouseup', () => {
      if (!mouseDragging) return;
      mouseDragging = false;
      stage.style.cursor = '';
    });

    stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 0.87;
        const nextScale = Math.max(1, Math.min(4.5, +(imgState.scale * factor).toFixed(3)));
        if (nextScale <= 1.01) {
          imgState.scale = 1;
          imgState.panX = 0;
          imgState.panY = 0;
        } else {
          const rect = stage.getBoundingClientRect();
          const fx = e.clientX - (rect.left + rect.width / 2);
          const fy = e.clientY - (rect.top + rect.height / 2);
          const ratio = nextScale / (imgState.scale || 1);
          imgState.panX = fx - (fx - imgState.panX) * ratio;
          imgState.panY = fy - (fy - imgState.panY) * ratio;
          imgState.scale = nextScale;
        }
        applyImageTransform(false);
      },
      { passive: false }
    );
  }

  /* ------------------------------------------------------------------------
   * 16. Full-Screen Video Viewer
   * ------------------------------------------------------------------------ */
  const vidState = {
    item: null,
    fromOffline: false,
    blobUrl: null
  };

  async function openVideoViewer(item, fromOffline = false) {
    const overlay = document.getElementById('video-viewer');
    const titleEl = document.getElementById('vid-viewer-title');
    const videoEl = document.getElementById('video-player-el');
    const loadingEl = document.getElementById('vid-loading');
    const speedSel = document.getElementById('vid-speed-select');

    vidState.item = item;
    vidState.fromOffline = fromOffline;
    titleEl.textContent = item.title || 'Video';
    speedSel.value = '1';
    videoEl.playbackRate = 1;
    overlay.classList.remove('is-fullscreen');
    overlay._nativeFs = false;
    loadingEl.classList.remove('hidden');
    overlay.classList.remove('hidden');

    if (vidState.blobUrl) {
      URL.revokeObjectURL(vidState.blobUrl);
      vidState.blobUrl = null;
    }

    try {
      if (item.url && !item.fileId && !fromOffline) {
        videoEl.src = item.url;
      } else {
        const { blob } = await resolveItemBlob(item);
        vidState.blobUrl = URL.createObjectURL(blob);
        videoEl.src = vidState.blobUrl;
      }
    } catch (err) {
      if (item.url) {
        videoEl.src = item.url;
      } else {
        showToast(err.message || t('errorLoadTitle'), 'error');
      }
    } finally {
      loadingEl.classList.add('hidden');
    }
  }

  function closeVideoViewer() {
    const overlay = document.getElementById('video-viewer');
    const videoEl = document.getElementById('video-player-el');
    setViewerFullscreen(overlay, false);
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
    overlay.classList.add('hidden');
    if (vidState.blobUrl) {
      URL.revokeObjectURL(vidState.blobUrl);
      vidState.blobUrl = null;
    }
  }

  /* ------------------------------------------------------------------------
   * 17. Bottom Sheet System & Modals
   * ------------------------------------------------------------------------ */
  function openSheet(title, bodyHtml) {
    document.getElementById('sheet-title').textContent = title;
    document.getElementById('sheet-body').innerHTML = bodyHtml;
    document.getElementById('sheet-backdrop').classList.remove('hidden');
  }

  function closeSheet() {
    document.getElementById('sheet-backdrop').classList.add('hidden');
    document.getElementById('sheet-body').innerHTML = '';
    window.dispatchEvent(new CustomEvent('lib:sheet-closed'));
  }

  function openFileDetailsSheet(item, fromOffline = false) {
    const idStr = String(item.id);
    const savedOffline = state.offlineIds.has(idStr);
    const metaParts = [
      t('typeLabels')[item.type] || item.type || 'file',
      item.size ? formatBytes(item.size) : '',
      item.createdAt ? formatDateShort(item.createdAt) : ''
    ].filter(Boolean);

    const customLogo = getResolvedItemLogo(item);
    const detailsIconHtml = customLogo
      ? `<div class="logo-preview-wrap"><img src="${escapeHtml(customLogo)}" alt="${escapeHtml(item.title)}" class="logo-preview-img" /></div>`
      : `<span class="type-icon-box type-${escapeHtml(item.type || 'file')}">${ICONS[item.type || 'file'] || ICONS.file}</span>`;

    openSheet(
      t('fileDetails'),
      `<div class="stack-form">
         <div class="file-details-head">
           ${detailsIconHtml}
           <div>
             <div style="font-size:16px;font-weight:700;">${escapeHtml(item.title)}</div>
             <div class="card-meta" style="margin-top:6px;">${metaParts.map((p) => `<span>${escapeHtml(p)}</span>`).join('<span aria-hidden="true">·</span>')}</div>
           </div>
         </div>
         <div class="btn-row">
           <button type="button" class="btn btn-primary" id="sheet-file-open">${t('open')}</button>
           <button type="button" class="btn btn-secondary" id="sheet-file-dl">${t('download')}</button>
         </div>
         <div class="btn-row">
           <button type="button" class="btn btn-secondary" id="sheet-file-offline">${t(savedOffline ? 'removeOffline' : 'saveOffline')}</button>
           <button type="button" class="btn btn-secondary" id="sheet-file-share">${t('share')}</button>
         </div>
       </div>`
    );

    document.getElementById('sheet-file-open').addEventListener('click', async () => {
      try {
        const { blob } = await resolveItemBlob(item);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      } catch (e) {
        if (item.url) {
          const a = document.createElement('a');
          a.href = item.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.click();
        }
      }
    });

    document.getElementById('sheet-file-dl').addEventListener('click', () => {
      downloadItem(item, fromOffline);
    });
    document.getElementById('sheet-file-offline').addEventListener('click', async () => {
      await toggleOfflineSave(item);
      closeSheet();
    });
    document.getElementById('sheet-file-share').addEventListener('click', () => {
      shareItem(item);
    });
  }

  /* ------------------------------------------------------------------------
   * 18. Admin Auth, Profile, Settings, Notices, Users & Content Sheets
   * ------------------------------------------------------------------------ */
  function openLoginSheet() {
    openSheet(
      t('adminLoginTitle'),
      `<p class="muted-text" style="margin:0 0 14px;font-size:13px;">${t('adminLoginDesc')}</p>
       <form id="login-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="login-phone">${t('phone')}</label>
           <input id="login-phone" type="tel" class="text-input" required autocomplete="tel" />
         </div>
         <div class="field-group">
           <label class="field-label" for="login-password">${t('password')}</label>
           <input id="login-password" type="password" class="text-input" required autocomplete="current-password" />
         </div>
         <button type="submit" class="btn btn-primary btn-full" id="login-submit-btn">${t('login')}</button>
       </form>`
    );

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const phone = document.getElementById('login-phone').value.trim();
      const password = document.getElementById('login-password').value;
      const btn = document.getElementById('login-submit-btn');
      btn.disabled = true;
      btn.textContent = t('loadingText');
      try {
        const res = await apiPost('login', { phone, password });
        state.token = res.token;
        state.user = res.user;
        localStorage.setItem(LS_KEYS.TOKEN, res.token);
        closeSheet();
        syncAdminUI();
        syncMissingLocalLogosToServer(state.settings);
        renderHome();
        renderProfileTab();
        showToast(t('savedSuccess'), 'success');
      } catch (err) {
        btn.disabled = false;
        btn.textContent = t('login');
      }
    });
  }

  function handleLogout() {
    localStorage.removeItem(LS_KEYS.TOKEN);
    state.token = '';
    state.user = null;
    syncAdminUI();
    renderHome();
    renderProfileTab();
  }

  function resizeImageFileToDataUrl(file, maxSize = 256) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function resizeLogoFileToDataUrl(file, maxSize = 160) {
    return new Promise((resolve, reject) => {
      if (!file || !String(file.type || '').startsWith('image/')) {
        reject(new Error(t('invalidLogoImage')));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const preserveAlpha = /png|webp|svg/i.test(file.type || '');
          const attempts = preserveAlpha
            ? [
                { size: maxSize, mime: 'image/png', q: 0.9 },
                { size: 128, mime: 'image/webp', q: 0.84 },
                { size: 96, mime: 'image/webp', q: 0.78 },
                { size: 96, mime: 'image/jpeg', q: 0.78 },
                { size: 72, mime: 'image/jpeg', q: 0.7 }
              ]
            : [
                { size: maxSize, mime: 'image/jpeg', q: 0.84 },
                { size: 128, mime: 'image/jpeg', q: 0.78 },
                { size: 96, mime: 'image/jpeg', q: 0.72 },
                { size: 72, mime: 'image/jpeg', q: 0.65 }
              ];
          let best = '';
          for (const opt of attempts) {
            const scale = Math.min(1, opt.size / Math.max(img.width, img.height));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            best = canvas.toDataURL(opt.mime, opt.q);
            if (best.length <= MAX_SHEET_CELL_CHARS) {
              break;
            }
          }
          resolve(best);
        };
        img.onerror = () => reject(new Error(t('invalidLogoImage')));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error(t('invalidLogoImage')));
      reader.readAsDataURL(file);
    });
  }

  function renderLogoPickerFieldHtml(
    prefix,
    initialLogo,
    fallbackType = 'file',
    labelText = t('customLogoLabel'),
    hintText = t('logoHint')
  ) {
    const validInitial = isValidLogoUrl(initialLogo) ? initialLogo : '';
    const previewInner = validInitial
      ? `<img src="${escapeHtml(validInitial)}" alt="" class="logo-preview-img" />`
      : `<span class="type-icon-box type-${escapeHtml(fallbackType)}" style="width:40px;height:40px;">${ICONS[fallbackType] || ICONS.file}</span>`;
    return `
      <div class="field-group">
        <span class="field-label">${labelText}</span>
        <div class="logo-picker-box">
          <div class="logo-preview-wrap" id="${prefix}-logo-preview">${previewInner}</div>
          <div class="logo-picker-controls">
            <div class="logo-picker-actions">
              <label for="${prefix}-logo-input" class="btn btn-secondary btn-sm" style="min-height:36px;cursor:pointer;">${t('chooseLogo')}</label>
              <input id="${prefix}-logo-input" type="file" accept="image/*" class="sr-only" />
              <button type="button" class="btn btn-ghost btn-sm ${validInitial ? '' : 'hidden'}" id="${prefix}-logo-remove" style="min-height:36px;color:var(--danger);">${t('removeLogo')}</button>
            </div>
            <div class="logo-picker-hint">${hintText}</div>
          </div>
        </div>
      </div>
    `;
  }

  function bindLogoPickerField(prefix, initialLogo = '', fallbackType = 'file') {
    let currentLogo = isValidLogoUrl(initialLogo) ? initialLogo : '';
    const input = document.getElementById(`${prefix}-logo-input`);
    const preview = document.getElementById(`${prefix}-logo-preview`);
    const removeBtn = document.getElementById(`${prefix}-logo-remove`);

    const syncPreview = () => {
      if (preview) {
        preview.innerHTML = currentLogo
          ? `<img src="${escapeHtml(currentLogo)}" alt="" class="logo-preview-img" />`
          : `<span class="type-icon-box type-${escapeHtml(fallbackType)}" style="width:40px;height:40px;">${ICONS[fallbackType] || ICONS.file}</span>`;
      }
      if (removeBtn) {
        removeBtn.classList.toggle('hidden', !currentLogo);
      }
    };

    if (input) {
      input.addEventListener('change', async () => {
        const f = input.files && input.files[0];
        if (!f) return;
        try {
          currentLogo = await resizeLogoFileToDataUrl(f, 192);
          syncPreview();
        } catch (err) {
          showToast(err.message || t('invalidLogoImage'), 'error');
          input.value = '';
        }
      });
    }

    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        currentLogo = '';
        if (input) input.value = '';
        syncPreview();
      });
    }

    return {
      getLogo: () => currentLogo
    };
  }

  function openEditProfileSheet() {
    openSheet(
      t('editProfile'),
      `<form id="edit-profile-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="prof-name">${t('name')}</label>
           <input id="prof-name" type="text" class="text-input" value="${escapeHtml(state.user?.name || '')}" required />
         </div>
         <div class="field-group">
           <label class="field-label" for="prof-photo">${t('photoLabel')}</label>
           <input id="prof-photo" type="file" accept="image/*" class="text-input" />
         </div>
         <div class="field-group">
           <label class="field-label" for="prof-new-pw">${t('newPassword')}</label>
           <input id="prof-new-pw" type="password" class="text-input" autocomplete="new-password" />
         </div>
         <button type="submit" class="btn btn-primary btn-full" id="prof-save-btn">${t('save')}</button>
       </form>`
    );

    document.getElementById('edit-profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('prof-save-btn');
      btn.disabled = true;
      try {
        const name = document.getElementById('prof-name').value.trim();
        const newPassword = document.getElementById('prof-new-pw').value;
        const photoInput = document.getElementById('prof-photo');
        let photo = state.user?.photo || '';
        if (photoInput.files && photoInput.files[0]) {
          photo = await resizeImageFileToDataUrl(photoInput.files[0], 256);
        }
        const payload = { name, photo };
        if (newPassword) payload.newPassword = newPassword;

        const res = await apiPost('updateProfile', payload);
        if (res.user) state.user = res.user;
        closeSheet();
        syncAdminUI();
        renderProfileTab();
        showToast(t('savedSuccess'), 'success');
      } catch (err) {
        btn.disabled = false;
      }
    });
  }

  function openChangePasswordSheet() {
    openSheet(
      t('changePassword'),
      `<form id="change-pw-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="cp-old">${t('oldPassword')}</label>
           <input id="cp-old" type="password" class="text-input" required />
         </div>
         <div class="field-group">
           <label class="field-label" for="cp-new">${t('newPassword')}</label>
           <input id="cp-new" type="password" class="text-input" required />
         </div>
         <button type="submit" class="btn btn-primary btn-full" id="cp-save-btn">${t('save')}</button>
       </form>`
    );

    document.getElementById('change-pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('cp-save-btn');
      btn.disabled = true;
      try {
        await apiPost('changePassword', {
          oldPassword: document.getElementById('cp-old').value,
          newPassword: document.getElementById('cp-new').value
        });
        closeSheet();
        showToast(t('savedSuccess'), 'success');
      } catch (err) {
        btn.disabled = false;
      }
    });
  }

  function openManageNoticesSheet() {
    const renderList = () => {
      const listHtml =
        state.notices.length === 0
          ? `<p class="muted-text" style="font-size:13px;">—</p>`
          : state.notices
              .map(
                (n) => `
          <div class="manage-row">
            <div class="manage-row-info">
              <div class="manage-row-title">${escapeHtml(n.text)}</div>
            </div>
            <button type="button" class="icon-btn" data-del-notice="${escapeHtml(n.id)}" aria-label="${t('delete')}">${ICONS.trash}</button>
          </div>`
              )
              .join('');
      const el = document.getElementById('notices-manage-list');
      if (el) el.innerHTML = listHtml;
    };

    openSheet(
      t('manageNotices'),
      `<form id="add-notice-form" class="stack-form">
         <textarea id="notice-input" class="textarea-input" placeholder="${escapeHtml(t('addNoticePlaceholder'))}" required></textarea>
         <button type="submit" class="btn btn-primary btn-full" id="add-notice-btn">${t('addNoticeBtn')}</button>
       </form>
       <div id="notices-manage-list" class="manage-list"></div>`
    );
    renderList();

    document.getElementById('add-notice-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('notice-input');
      const text = input.value.trim();
      if (!text) return;
      const btn = document.getElementById('add-notice-btn');
      btn.disabled = true;
      try {
        await apiPost('addNotice', { text });
        input.value = '';
        await fetchNotices();
        renderList();
        showToast(t('savedSuccess'), 'success');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('notices-manage-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-notice]');
      if (!btn) return;
      const id = btn.getAttribute('data-del-notice');
      openConfirmSheet(t('delete'), t('confirmDeleteNotice'), async () => {
        await apiPost('deleteNotice', { id });
        await fetchNotices();
        showToast(t('deletedSuccess'));
        openManageNoticesSheet();
      });
    });
  }

  function openAppSettingsSheet() {
    const s = state.settings;
    openSheet(
      t('appSettings'),
      `<form id="app-settings-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="set-app-name">${t('appNameLabel')}</label>
           <input id="set-app-name" type="text" class="text-input" value="${escapeHtml(s.appName || 'My Library')}" required />
         </div>
         <div class="field-group">
           <label class="field-label" for="set-theme">${t('defaultThemeLabel')}</label>
           <select id="set-theme" class="select-input">
             <option value="auto" ${s.theme === 'auto' ? 'selected' : ''}>${t('themeAuto')}</option>
             <option value="light" ${s.theme === 'light' ? 'selected' : ''}>${t('themeLight')}</option>
             <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>${t('themeDark')}</option>
           </select>
         </div>
         <div class="field-group">
           <label class="field-label" for="set-view">${t('defaultViewLabel')}</label>
           <select id="set-view" class="select-input">
             <option value="grid" ${s.defaultView === 'grid' ? 'selected' : ''}>${t('gridView')}</option>
             <option value="list" ${s.defaultView === 'list' ? 'selected' : ''}>${t('listView')}</option>
           </select>
         </div>
         <div class="field-group">
           <label class="field-label" for="set-clock">${t('clockDefaultLabel')}</label>
           <select id="set-clock" class="select-input">
             <option value="true" ${String(s.clockEnabled) !== 'false' ? 'selected' : ''}>${t('showClock')}</option>
             <option value="false" ${String(s.clockEnabled) === 'false' ? 'selected' : ''}>${t('hideClock')}</option>
           </select>
         </div>
         <div class="field-group">
           <label class="field-label" for="set-api-url">${t('serverUrlSetting')}</label>
           <input id="set-api-url" type="url" class="text-input" value="${escapeHtml(getApiUrl())}" required />
         </div>
         <button type="submit" class="btn btn-primary btn-full" id="save-settings-btn">${t('save')}</button>
       </form>`
    );

    document.getElementById('app-settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('save-settings-btn');
      btn.disabled = true;
      try {
        const newApi = document.getElementById('set-api-url').value.trim();
        if (newApi) localStorage.setItem(LS_KEYS.API_URL, newApi);

        const nextSettings = {
          ...state.settings,
          appName: document.getElementById('set-app-name').value.trim() || 'My Library',
          theme: document.getElementById('set-theme').value,
          defaultView: document.getElementById('set-view').value,
          clockEnabled: document.getElementById('set-clock').value
        };
        await apiPost('saveSettings', { settings: nextSettings });
        state.settings = nextSettings;
        applySettingsToUI();
        renderHome();
        renderProfileTab();
        closeSheet();
        showToast(t('savedSuccess'), 'success');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function openApiUrlSheet() {
    openSheet(
      t('serverUrlSetting'),
      `<form id="api-url-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="api-url-input">Apps Script URL</label>
           <input id="api-url-input" type="url" class="text-input" value="${escapeHtml(getApiUrl())}" required />
         </div>
         <button type="submit" class="btn btn-primary btn-full">${t('save')}</button>
       </form>`
    );

    document.getElementById('api-url-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('api-url-input').value.trim();
      if (!val.startsWith('https://')) {
        showToast(t('invalidHttps'), 'error');
        return;
      }
      localStorage.setItem(LS_KEYS.API_URL, val);
      closeSheet();
      loadInitialData();
      showToast(t('savedSuccess'), 'success');
    });
  }

  async function openManageUsersSheet() {
    openSheet(
      t('manageUsers'),
      `<form id="add-user-form" class="stack-form">
         <div class="info-card-title">${t('addUserTitle')}</div>
         <input id="user-name" type="text" class="text-input" placeholder="${escapeHtml(t('name'))}" required />
         <input id="user-phone" type="tel" class="text-input" placeholder="${escapeHtml(t('phone'))}" required />
         <input id="user-pw" type="password" class="text-input" placeholder="${escapeHtml(t('password'))}" required />
         <button type="submit" class="btn btn-primary btn-full" id="add-user-btn">${t('addUserBtn')}</button>
       </form>
       <div id="users-list-wrap" class="manage-list">
         <div style="display:flex;justify-content:center;padding:18px;"><span class="spinner-inline"></span></div>
       </div>`
    );

    const loadUsers = async () => {
      const wrap = document.getElementById('users-list-wrap');
      if (!wrap) return;
      try {
        const res = await apiPost('listUsers', {});
        const users = Array.isArray(res.users) ? res.users : [];
        wrap.innerHTML = users
          .map((u) => {
            const isSelf = state.user && String(u.id) === String(state.user.id);
            return `
            <div class="manage-row">
              <div class="manage-row-info">
                <div class="manage-row-title">${escapeHtml(u.name)}</div>
                <div class="manage-row-sub tabular-text">${escapeHtml(u.phone)} · ${escapeHtml(u.role || 'admin')}</div>
              </div>
              ${
                isSelf
                  ? ''
                  : `<button type="button" class="icon-btn" data-del-user="${escapeHtml(u.id)}" aria-label="${t('delete')}">${ICONS.trash}</button>`
              }
            </div>`;
          })
          .join('');
      } catch (err) {
        wrap.innerHTML = `<p class="field-error">${escapeHtml(err.message)}</p>`;
      }
    };

    loadUsers();

    document.getElementById('add-user-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('add-user-btn');
      btn.disabled = true;
      try {
        await apiPost('addUser', {
          name: document.getElementById('user-name').value.trim(),
          phone: document.getElementById('user-phone').value.trim(),
          password: document.getElementById('user-pw').value
        });
        document.getElementById('add-user-form').reset();
        await loadUsers();
        showToast(t('savedSuccess'), 'success');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('users-list-wrap').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-user]');
      if (!btn) return;
      const uid = btn.getAttribute('data-del-user');
      if (state.user && String(uid) === String(state.user.id)) {
        showToast(t('cannotDeleteSelf'), 'error');
        return;
      }
      openConfirmSheet(t('delete'), t('confirmDeleteUser'), async () => {
        await apiPost('deleteUser', { id: uid });
        showToast(t('deletedSuccess'));
        openManageUsersSheet();
      });
    });
  }

  function openConfirmSheet(title, message, onConfirm) {
    openSheet(
      title,
      `<div class="stack-form">
         <p style="margin:0;font-size:14px;color:var(--text-secondary);">${escapeHtml(message)}</p>
         <div class="btn-row" style="margin-top:8px;">
           <button type="button" class="btn btn-secondary" id="confirm-cancel-btn">${t('cancel')}</button>
           <button type="button" class="btn btn-danger" id="confirm-ok-btn">${t('delete')}</button>
         </div>
       </div>`
    );
    document.getElementById('confirm-cancel-btn').addEventListener('click', closeSheet);
    document.getElementById('confirm-ok-btn').addEventListener('click', async () => {
      const okBtn = document.getElementById('confirm-ok-btn');
      okBtn.disabled = true;
      await onConfirm();
    });
  }

  /* ------------------------------------------------------------------------
   * 19. Admin Add Content FAB Sheet & Folder/Item Management Sheets
   * ------------------------------------------------------------------------ */
  function openAddContentSheet() {
    openSheet(
      t('addContent'),
      `<div class="action-sheet-grid">
         <button type="button" class="action-tile" data-add-kind="file">
           <span class="type-icon-box type-file" style="width:36px;height:36px;">${ICONS.file}</span>
           <span>${t('uploadFile')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="image">
           <span class="type-icon-box type-image" style="width:36px;height:36px;">${ICONS.image}</span>
           <span>${t('uploadImage')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="video">
           <span class="type-icon-box type-video" style="width:36px;height:36px;">${ICONS.video}</span>
           <span>${t('uploadVideo')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="folder">
           <span class="type-icon-box type-folder" style="width:36px;height:36px;">${ICONS.folder}</span>
           <span>${t('newFolder')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="link">
           <span class="type-icon-box type-link" style="width:36px;height:36px;">${ICONS.link}</span>
           <span>${t('addLink')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="whatsapp">
           <span class="type-icon-box type-whatsapp" style="width:36px;height:36px;">${ICONS.whatsapp}</span>
           <span>${t('addWhatsapp')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="facebook">
           <span class="type-icon-box type-facebook" style="width:36px;height:36px;">${ICONS.facebook}</span>
           <span>${t('addFacebook')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="exam">
           <span class="type-icon-box type-link" style="width:36px;height:36px;">${ICONS.exam}</span>
           <span>${t('createExam')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="exam-folder">
           <span class="type-icon-box type-folder" style="width:36px;height:36px;">${ICONS.folder}</span>
           <span>${t('createExamFolder')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="special-exam">
           <span class="type-icon-box type-link" style="width:36px;height:36px;">${ICONS.exam}</span>
           <span>${t('createSpecialExam')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="simulation">
           <span class="type-icon-box type-link" style="width:36px;height:36px;">${ICONS.simulation}</span>
           <span>${t('createSimulation')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="simulation-folder">
           <span class="type-icon-box type-folder" style="width:36px;height:36px;">${ICONS.folder}</span>
           <span>${t('createSimulationFolder')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="home-sim-folder">
           <span class="type-icon-box type-sim-folder" style="width:36px;height:36px;">${ICONS.simulation}</span>
           <span>${t('homeSimFolder')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="home-exam-folder">
           <span class="type-icon-box type-exam-folder" style="width:36px;height:36px;">${ICONS.exam}</span>
           <span>${t('homeExamFolder')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="home-pdf-folder">
           <span class="type-icon-box type-pdf-folder" style="width:36px;height:36px;">${ICONS.pdf}</span>
           <span>${t('homePdfFolder')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="home-image-folder">
           <span class="type-icon-box type-image-folder" style="width:36px;height:36px;">${ICONS.image}</span>
           <span>${t('homeImageFolder')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="home-video-folder">
           <span class="type-icon-box type-video-folder" style="width:36px;height:36px;">${ICONS.video}</span>
           <span>${t('homeVideoFolder')}</span>
         </button>
         <button type="button" class="action-tile" data-add-kind="home-file-folder">
           <span class="type-icon-box type-file-folder" style="width:36px;height:36px;">${ICONS.folder}</span>
           <span>${t('homeFileFolder')}</span>
         </button>
       </div>`
    );

    document.querySelectorAll('[data-add-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.getAttribute('data-add-kind');
        if (kind === 'exam') {
          closeSheet();
          switchTab('exams');
          window.dispatchEvent(new CustomEvent('lib:open-exam-creator'));
        } else if (kind === 'exam-folder') {
          closeSheet();
          switchTab('exams');
          window.dispatchEvent(new CustomEvent('lib:open-exam-folder'));
        } else if (kind === 'special-exam') {
          closeSheet();
          switchTab('exams');
          window.dispatchEvent(new CustomEvent('lib:open-special-exam'));
        } else if (kind === 'simulation') {
          closeSheet();
          switchTab('simulations');
          window.dispatchEvent(new CustomEvent('lib:open-simulation-creator'));
        } else if (kind === 'simulation-folder') {
          closeSheet();
          switchTab('simulations');
          window.dispatchEvent(new CustomEvent('lib:open-simulation-folder'));
        } else if (kind === 'home-sim-folder') {
          closeSheet();
          openHomeSimFolderModal(null);
        } else if (kind === 'home-exam-folder') {
          closeSheet();
          openHomeScriptFolderModal(null, 'exam');
        } else if (kind === 'home-pdf-folder') {
          closeSheet();
          openHomeScriptFolderModal(null, 'pdf');
        } else if (kind === 'home-image-folder') {
          closeSheet();
          openHomeScriptFolderModal(null, 'image');
        } else if (kind === 'home-video-folder') {
          closeSheet();
          openHomeScriptFolderModal(null, 'video');
        } else if (kind === 'home-file-folder') {
          closeSheet();
          openHomeScriptFolderModal(null, 'file');
        } else if (kind === 'folder') openCreateFolderSheet();
        else if (kind === 'file' || kind === 'image' || kind === 'video') openUploadSheet(kind);
        else openAddLinkSheet(kind);
      });
    });
  }

  function buildHomeLibraryParentOptions() {
    return [{ id: '', label: t('rootFolderName') }].concat(
      state.folders.map((f) => ({
        id: String(f.id),
        label: getFolderPathString(f.id)
      }))
    );
  }

  function openHomeSimFolderModal(editingFolder) {
    window.dispatchEvent(
      new CustomEvent('lib:open-home-sim-folder-creator', {
        detail: {
          editingFolder: editingFolder || null,
          defaultParentId: editingFolder ? editingFolder.parentId || '' : state.currentFolderId || '',
          parentOptions: buildHomeLibraryParentOptions()
        }
      })
    );
  }

  function findHomeSimFolderById(id) {
    return (state.homeSimFolders || []).find((f) => String(f.id) === String(id)) || null;
  }

  function openHomeSimFolderMenuSheet(folder) {
    if (!folder) return;
    openSheet(
      folder.name,
      `<div class="menu-list">
         <button type="button" class="menu-row-btn" id="hsfm-open">
           <span class="menu-row-left">${t('open')}</span>
           ${ICONS.chevronRight}
         </button>
         <button type="button" class="menu-row-btn" id="hsfm-edit">
           <span class="menu-row-left">${t('edit')}</span>
           ${ICONS.chevronRight}
         </button>
         <button type="button" class="menu-row-btn" id="hsfm-delete" style="color:var(--danger);">
           <span class="menu-row-left">${t('delete')}</span>
           ${ICONS.trash}
         </button>
       </div>`
    );

    document.getElementById('hsfm-open').addEventListener('click', () => {
      closeSheet();
      window.dispatchEvent(new CustomEvent('lib:open-home-sim-folder', { detail: { folder } }));
    });
    document.getElementById('hsfm-edit').addEventListener('click', () => {
      closeSheet();
      openHomeSimFolderModal(folder);
    });
    document.getElementById('hsfm-delete').addEventListener('click', () => {
      openConfirmSheet(t('delete'), t('confirmDeleteHomeSimFolder'), async () => {
        closeSheet();
        window.dispatchEvent(new CustomEvent('lib:delete-home-sim-folder', { detail: { folder } }));
      });
    });
  }

  function openHomeScriptFolderModal(editingFolder, defaultKind) {
    window.dispatchEvent(
      new CustomEvent('lib:open-home-script-folder-creator', {
        detail: {
          editingFolder: editingFolder || null,
          defaultKind: defaultKind || (editingFolder ? editingFolder.kind : 'pdf'),
          defaultParentId: editingFolder ? editingFolder.parentId || '' : state.currentFolderId || '',
          parentOptions: buildHomeLibraryParentOptions()
        }
      })
    );
  }

  function findHomeScriptFolderById(id) {
    return (state.homeScriptFolders || []).find((f) => String(f.id) === String(id)) || null;
  }

  function openHomeScriptFolderMenuSheet(folder) {
    if (!folder) return;
    openSheet(
      folder.name,
      `<div class="menu-list">
         <button type="button" class="menu-row-btn" id="hscfm-open">
           <span class="menu-row-left">${t('open')}</span>
           ${ICONS.chevronRight}
         </button>
         <button type="button" class="menu-row-btn" id="hscfm-edit">
           <span class="menu-row-left">${t('edit')}</span>
           ${ICONS.chevronRight}
         </button>
         <button type="button" class="menu-row-btn" id="hscfm-delete" style="color:var(--danger);">
           <span class="menu-row-left">${t('delete')}</span>
           ${ICONS.trash}
         </button>
       </div>`
    );

    document.getElementById('hscfm-open').addEventListener('click', () => {
      closeSheet();
      window.dispatchEvent(new CustomEvent('lib:open-home-script-folder', { detail: { folder } }));
    });
    document.getElementById('hscfm-edit').addEventListener('click', () => {
      closeSheet();
      openHomeScriptFolderModal(folder, folder.kind);
    });
    document.getElementById('hscfm-delete').addEventListener('click', () => {
      openConfirmSheet(t('delete'), t('confirmDeleteHomeScriptFolder'), async () => {
        closeSheet();
        window.dispatchEvent(new CustomEvent('lib:delete-home-script-folder', { detail: { folder } }));
      });
    });
  }

  function openCreateFolderSheet() {
    openSheet(
      t('newFolder'),
      `<form id="create-folder-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="new-folder-name">${t('name')}</label>
           <input id="new-folder-name" type="text" class="text-input" required />
         </div>
         ${renderLogoPickerFieldHtml('nf', '', 'folder', t('folderLogoLabel'), t('folderLogoHint'))}
         <button type="submit" class="btn btn-primary btn-full" id="create-folder-btn">${t('save')}</button>
       </form>`
    );

    const folderLogoPicker = bindLogoPickerField('nf', '', 'folder');

    document.getElementById('create-folder-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('create-folder-btn');
      btn.disabled = true;
      try {
        const name = document.getElementById('new-folder-name').value.trim();
        const parentId = state.currentFolderId || '';
        const customLogo = folderLogoPicker.getLogo();
        const prevFolders = [...state.folders];
        const payload = { name, parentId };
        if (customLogo) {
          payload.logo = customLogo;
        }
        let createRes = null;
        try {
          createRes = await apiPost('createFolder', payload, { silent: Boolean(customLogo) });
        } catch (err) {
          if (customLogo) {
            createRes = await apiPost('createFolder', { name, parentId });
          } else {
            throw err;
          }
        }
        closeSheet();
        await loadCurrentFolder();
        if (customLogo) {
          const createdId =
            (createRes && (createRes.id || (createRes.folder && createRes.folder.id))) ||
            findNewlyCreatedFolderId(prevFolders, state.folders, name, parentId);
          if (createdId) {
            await setLocalFolderLogo(createdId, customLogo, true);
            renderHome();
          }
        }
        showToast(t('savedSuccess'), 'success');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function openUploadSheet(kind) {
    const acceptMap = {
      image: 'image/*',
      video: 'video/*',
      file: '*/*'
    };
    const titleMap = {
      image: t('uploadImage'),
      video: t('uploadVideo'),
      file: t('uploadFile')
    };

    openSheet(
      titleMap[kind] || t('uploadFile'),
      `<form id="upload-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="up-file">${t('selectFile')}</label>
           <input id="up-file" type="file" accept="${acceptMap[kind] || '*/*'}" class="text-input" required />
           <div id="up-size-error" class="field-error hidden">${t('fileTooLarge')}</div>
         </div>
         <div class="field-group">
           <label class="field-label" for="up-title">${t('title')}</label>
           <input id="up-title" type="text" class="text-input" required />
         </div>
         ${renderLogoPickerFieldHtml('up', '', kind)}
         <div id="up-progress-box" class="upload-progress-box hidden">
           <div class="upload-progress-head">
             <span style="display:inline-flex;align-items:center;gap:8px;"><span class="spinner-inline"></span>${t('uploading')}</span>
             <span id="up-pct" class="tabular-text">0%</span>
           </div>
           <div class="progress-track">
             <div id="up-bar" class="progress-fill" style="width:0%"></div>
           </div>
         </div>
         <button type="submit" class="btn btn-primary btn-full" id="up-submit-btn">${t('save')}</button>
       </form>`
    );

    const fileInput = document.getElementById('up-file');
    const titleInput = document.getElementById('up-title');
    const sizeErr = document.getElementById('up-size-error');
    const submitBtn = document.getElementById('up-submit-btn');
    const logoPicker = bindLogoPickerField('up', '', kind);

    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (!titleInput.value.trim()) {
        titleInput.value = f.name;
      }
      const tooLarge = f.size > MAX_UPLOAD_BYTES;
      sizeErr.classList.toggle('hidden', !tooLarge);
      submitBtn.disabled = tooLarge;
      if (tooLarge) showToast(t('fileTooLarge'), 'error');
    });

    document.getElementById('upload-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (file.size > MAX_UPLOAD_BYTES) {
        sizeErr.classList.remove('hidden');
        showToast(t('fileTooLarge'), 'error');
        return;
      }

      const progressBox = document.getElementById('up-progress-box');
      const pctEl = document.getElementById('up-pct');
      const barEl = document.getElementById('up-bar');
      const setProgress = (p) => {
        pctEl.textContent = `${p}%`;
        barEl.style.width = `${p}%`;
      };

      submitBtn.disabled = true;
      progressBox.classList.remove('hidden');
      setProgress(5);

      try {
        const base64Body = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onprogress = (evt) => {
            if (evt.lengthComputable) {
              setProgress(Math.round((evt.loaded / evt.total) * 28));
            }
          };
          reader.onload = () => {
            const raw = String(reader.result || '');
            const commaIdx = raw.indexOf(',');
            resolve(commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw);
          };
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });

        const itemTitle = titleInput.value.trim() || file.name;
        const folderId = state.currentFolderId || '';
        const customLogo = logoPicker.getLogo();
        const prevItems = [...state.items];

        setProgress(30);
        const uploadPayload = {
          folderId,
          title: itemTitle,
          mime: file.type || 'application/octet-stream',
          data: base64Body
        };
        if (customLogo) {
          uploadPayload.logo = customLogo;
        }
        const uploadRes = await apiUploadWithProgress(uploadPayload, setProgress);

        closeSheet();
        await loadCurrentFolder();
        if (customLogo) {
          const createdId =
            (uploadRes && (uploadRes.id || (uploadRes.item && uploadRes.item.id))) ||
            findNewlyCreatedItemId(prevItems, state.items, itemTitle, folderId);
          if (createdId) {
            await setLocalItemLogo(createdId, customLogo, true);
            renderHome();
          }
        }
        showToast(t('savedSuccess'), 'success');
      } catch (err) {
        progressBox.classList.add('hidden');
        setProgress(0);
        submitBtn.disabled = false;
      }
    });
  }

  function validateUrlForType(url, type) {
    if (!url.startsWith('https://')) {
      return t('invalidHttps');
    }
    if (type === 'whatsapp' && !url.toLowerCase().includes('chat.whatsapp.com')) {
      return t('invalidWhatsapp');
    }
    if (
      type === 'facebook' &&
      !url.toLowerCase().includes('facebook.com') &&
      !url.toLowerCase().includes('fb.com')
    ) {
      return t('invalidFacebook');
    }
    return '';
  }

  function openAddLinkSheet(type) {
    const titleMap = {
      link: t('addLink'),
      whatsapp: t('addWhatsapp'),
      facebook: t('addFacebook')
    };

    openSheet(
      titleMap[type] || t('addLink'),
      `<form id="add-link-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="link-title">${t('title')}</label>
           <input id="link-title" type="text" class="text-input" required />
         </div>
         <div class="field-group">
           <label class="field-label" for="link-url">${t('url')}</label>
           <input id="link-url" type="url" class="text-input" placeholder="https://..." required />
           <div id="link-url-err" class="field-error hidden"></div>
         </div>
         ${renderLogoPickerFieldHtml('link', '', type)}
         <button type="submit" class="btn btn-primary btn-full" id="add-link-btn">${t('save')}</button>
       </form>`
    );

    const linkLogoPicker = bindLogoPickerField('link', '', type);

    document.getElementById('add-link-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('link-title').value.trim();
      const url = document.getElementById('link-url').value.trim();
      const errEl = document.getElementById('link-url-err');
      const errMsg = validateUrlForType(url, type);
      if (errMsg) {
        errEl.textContent = errMsg;
        errEl.classList.remove('hidden');
        return;
      }
      errEl.classList.add('hidden');
      const btn = document.getElementById('add-link-btn');
      btn.disabled = true;
      try {
        const folderId = state.currentFolderId || '';
        const customLogo = linkLogoPicker.getLogo();
        const prevItems = [...state.items];
        const linkPayload = {
          folderId,
          title,
          url,
          type
        };
        if (customLogo) {
          linkPayload.logo = customLogo;
        }
        const addRes = await apiPost('addLink', linkPayload);
        closeSheet();
        await loadCurrentFolder();
        if (customLogo) {
          const createdId =
            (addRes && (addRes.id || (addRes.item && addRes.item.id))) ||
            findNewlyCreatedItemId(prevItems, state.items, title, folderId);
          if (createdId) {
            await setLocalItemLogo(createdId, customLogo, true);
            renderHome();
          }
        }
        showToast(t('savedSuccess'), 'success');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function openEditFolderSheet(folder) {
    const existingLogo = getResolvedFolderLogo(folder);
    openSheet(
      t('editFolder'),
      `<form id="edit-folder-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="ef-name">${t('name')}</label>
           <input id="ef-name" type="text" class="text-input" value="${escapeHtml(folder.name)}" required />
         </div>
         ${renderLogoPickerFieldHtml('ef', existingLogo, 'folder', t('folderLogoLabel'), t('folderLogoHint'))}
         <button type="submit" class="btn btn-primary btn-full" id="ef-save-btn">${t('save')}</button>
       </form>`
    );

    const editFolderLogoPicker = bindLogoPickerField('ef', existingLogo, 'folder');

    document.getElementById('edit-folder-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('ef-name').value.trim();
      if (!name) return;
      const nextLogo = editFolderLogoPicker.getLogo();
      const saveBtn = document.getElementById('ef-save-btn');
      saveBtn.disabled = true;
      try {
        const nameChanged = name !== String(folder.name || '').trim();
        if (nameChanged) {
          await apiPost('renameFolder', { id: folder.id, name });
          folder.name = name;
        }
        // Best-effort sync to backend if updateFolder action is supported
        await apiPost(
          'updateFolder',
          { id: folder.id, name, logo: nextLogo },
          { silent: true }
        ).catch(() => null);
        await setLocalFolderLogo(folder.id, nextLogo, true);
        folder.logo = nextLogo;
        closeSheet();
        if (nameChanged) {
          await loadCurrentFolder();
        } else {
          renderHome();
        }
        showToast(t('savedSuccess'), 'success');
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  function openFolderMenuSheet(folder) {
    const pinned = isPinned(folder.pinned);
    openSheet(
      folder.name,
      `<div class="menu-list">
         <button type="button" class="menu-row-btn" id="fm-rename">
           <span class="menu-row-left">${t('rename')}</span>
           ${ICONS.chevronRight}
         </button>
         <button type="button" class="menu-row-btn" id="fm-logo">
           <span class="menu-row-left">${t('changeLogo')}</span>
           ${ICONS.image}
         </button>
         <button type="button" class="menu-row-btn" id="fm-pin">
           <span class="menu-row-left">${t(pinned ? 'unpin' : 'pin')}</span>
           ${ICONS.pin}
         </button>
         <button type="button" class="menu-row-btn" id="fm-delete" style="color:var(--danger);">
           <span class="menu-row-left">${t('delete')}</span>
           ${ICONS.trash}
         </button>
       </div>`
    );

    document.getElementById('fm-rename').addEventListener('click', () => {
      openEditFolderSheet(folder);
    });

    document.getElementById('fm-logo').addEventListener('click', () => {
      openEditFolderSheet(folder);
    });

    document.getElementById('fm-pin').addEventListener('click', async () => {
      await apiPost('togglePinFolder', { id: folder.id });
      closeSheet();
      await loadCurrentFolder();
    });

    document.getElementById('fm-delete').addEventListener('click', () => {
      openConfirmSheet(t('delete'), t('confirmDeleteFolder'), async () => {
        await apiPost('deleteFolder', { id: folder.id });
        await setLocalFolderLogo(folder.id, '', true);
        closeSheet();
        await loadCurrentFolder();
        showToast(t('deletedSuccess'));
      });
    });
  }

  function openEditItemSheet(item) {
    const existingLogo = getResolvedItemLogo(item);
    openSheet(
      t('edit'),
      `<form id="edit-item-form" class="stack-form">
         <div class="field-group">
           <label class="field-label" for="ei-title">${t('title')}</label>
           <input id="ei-title" type="text" class="text-input" value="${escapeHtml(item.title)}" required />
         </div>
         ${
           isLinkType(item.type)
             ? `<div class="field-group">
                  <label class="field-label" for="ei-url">${t('url')}</label>
                  <input id="ei-url" type="url" class="text-input" value="${escapeHtml(item.url || '')}" required />
                </div>`
             : ''
         }
         ${renderLogoPickerFieldHtml('ei', existingLogo, item.type || 'file')}
         <button type="submit" class="btn btn-primary btn-full" id="ei-save-btn">${t('save')}</button>
       </form>`
    );

    const editLogoPicker = bindLogoPickerField('ei', existingLogo, item.type || 'file');

    document.getElementById('edit-item-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('ei-title').value.trim();
      const urlEl = document.getElementById('ei-url');
      const url = urlEl ? urlEl.value.trim() : item.url || '';
      if (isLinkType(item.type)) {
        const errMsg = validateUrlForType(url, item.type);
        if (errMsg) {
          showToast(errMsg, 'error');
          return;
        }
      }
      const nextLogo = editLogoPicker.getLogo();
      const saveBtn = document.getElementById('ei-save-btn');
      saveBtn.disabled = true;
      try {
        await apiPost('updateItem', {
          id: item.id,
          title,
          url,
          folderId: item.folderId || '',
          logo: nextLogo
        });
        await setLocalItemLogo(item.id, nextLogo, true);
        item.logo = nextLogo;
        closeSheet();
        await loadCurrentFolder();
        if (state.activeTab === 'favorites') renderFavoritesTab();
        showToast(t('savedSuccess'), 'success');
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  function openItemMenuSheet(item) {
    const pinned = isPinned(item.pinned);
    openSheet(
      item.title,
      `<div class="menu-list">
         <button type="button" class="menu-row-btn" id="im-edit">
           <span class="menu-row-left">${t('edit')}</span>
           ${ICONS.chevronRight}
         </button>
         <button type="button" class="menu-row-btn" id="im-logo">
           <span class="menu-row-left">${t('changeLogo')}</span>
           ${ICONS.image}
         </button>
         <button type="button" class="menu-row-btn" id="im-move">
           <span class="menu-row-left">${t('move')}</span>
           ${ICONS.chevronRight}
         </button>
         <button type="button" class="menu-row-btn" id="im-pin">
           <span class="menu-row-left">${t(pinned ? 'unpin' : 'pin')}</span>
           ${ICONS.pin}
         </button>
         <button type="button" class="menu-row-btn" id="im-delete" style="color:var(--danger);">
           <span class="menu-row-left">${t('delete')}</span>
           ${ICONS.trash}
         </button>
       </div>`
    );

    document.getElementById('im-edit').addEventListener('click', () => {
      openEditItemSheet(item);
    });

    document.getElementById('im-logo').addEventListener('click', () => {
      openEditItemSheet(item);
    });

    document.getElementById('im-move').addEventListener('click', () => {
      openFolderPickerSheet(item);
    });

    document.getElementById('im-pin').addEventListener('click', async () => {
      await apiPost('togglePinItem', { id: item.id });
      closeSheet();
      await loadCurrentFolder();
    });

    document.getElementById('im-delete').addEventListener('click', () => {
      openConfirmSheet(t('delete'), t('confirmDeleteItem'), async () => {
        await apiPost('deleteItem', { id: item.id });
        await setLocalItemLogo(item.id, '', true);
        closeSheet();
        await loadCurrentFolder();
        showToast(t('deletedSuccess'));
      });
    });
  }

  function openFolderPickerSheet(item) {
    let selectedFolderId = String(item.folderId || '');
    const allChoices = [{ id: '', label: t('rootFolderName') }].concat(
      state.folders.map((f) => ({
        id: String(f.id),
        label: getFolderPathString(f.id)
      }))
    );

    const renderPicker = () => {
      const listHtml = allChoices
        .map(
          (ch) => `
          <button type="button" class="folder-pick-item ${selectedFolderId === ch.id ? 'selected' : ''}" data-pick-folder="${escapeHtml(ch.id)}">
            <span>${escapeHtml(ch.label)}</span>
            ${selectedFolderId === ch.id ? ICONS.check : ''}
          </button>`
        )
        .join('');
      const el = document.getElementById('folder-pick-list');
      if (el) el.innerHTML = listHtml;
    };

    openSheet(
      t('selectTargetFolder'),
      `<div id="folder-pick-list" class="folder-pick-list"></div>
       <button type="button" class="btn btn-primary btn-full" id="confirm-move-btn">${t('save')}</button>`
    );
    renderPicker();

    document.getElementById('folder-pick-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-folder]');
      if (!btn) return;
      selectedFolderId = btn.getAttribute('data-pick-folder');
      renderPicker();
    });

    document.getElementById('confirm-move-btn').addEventListener('click', async () => {
      const btn = document.getElementById('confirm-move-btn');
      btn.disabled = true;
      await apiPost('updateItem', {
        id: item.id,
        title: item.title,
        url: item.url || '',
        folderId: selectedFolderId,
        logo: getResolvedItemLogo(item)
      });
      closeSheet();
      await loadCurrentFolder();
      showToast(t('savedSuccess'), 'success');
    });
  }

  /* ------------------------------------------------------------------------
   * 20. Tab Navigation & Event Wiring
   * ------------------------------------------------------------------------ */
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });

    if (tabName === 'favorites') {
      renderFavoritesTab();
      refreshAllItemsForFavorites(true);
    } else if (tabName === 'offline') {
      renderOfflineTab();
    } else if (tabName === 'profile') {
      renderProfileTab();
    } else if (tabName === 'home') {
      renderHome();
    }
  }

  function bindEvents() {
    window.addEventListener('lib:open-admin-login', () => {
      openLoginSheet();
    });
    window.addEventListener('lib:admin-logout', () => {
      handleLogout();
    });
    window.addEventListener('lib:home-sim-folders-change', (evt) => {
      const detail = evt && evt.detail ? evt.detail : {};
      const list = Array.isArray(detail.folders) ? detail.folders : [];
      if (detail.fromFallback && (state.homeSimFolders || []).length > 0 && list.length === 0) {
        return;
      }
      state.homeSimFolders = list;
      if (state.settings && typeof state.settings === 'object') {
        for (const f of list) {
          if (f && f.id && typeof f.logo === 'string') {
            state.settings[`logo_hsf_${String(f.id)}`] = f.logo;
          }
        }
      }
      if (state.activeTab === 'home') {
        renderHome();
      }
    });
    window.addEventListener('lib:home-script-folders-change', (evt) => {
      const detail = evt && evt.detail ? evt.detail : {};
      const list = Array.isArray(detail.folders) ? detail.folders : [];
      if (detail.fromFallback && (state.homeScriptFolders || []).length > 0 && list.length === 0) {
        return;
      }
      state.homeScriptFolders = list;
      if (state.settings && typeof state.settings === 'object') {
        for (const f of list) {
          if (f && f.id && typeof f.logo === 'string') {
            state.settings[`logo_hscf_${String(f.id)}`] = f.logo;
          }
        }
      }
      if (state.activeTab === 'home') {
        renderHome();
      }
    });
    window.addEventListener('lib:home-sim-toast', (evt) => {
      const d = evt && evt.detail ? evt.detail : {};
      if (d.message) showToast(d.message, d.kind || 'info');
    });

    // Bottom Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    // Top Bar Buttons
    document.getElementById('brand-home-btn').addEventListener('click', () => {
      state.currentFolderId = '';
      state.searchQuery = '';
      document.getElementById('search-input').value = '';
      switchTab('home');
      loadCurrentFolder();
    });

    document.getElementById('top-profile-btn').addEventListener('click', () => {
      switchTab('profile');
    });

    document.getElementById('lang-toggle-btn').addEventListener('click', () => {
      state.lang = state.lang === 'bn' ? 'en' : 'bn';
      localStorage.setItem(LS_KEYS.LANG, state.lang);
      applyLanguageStrings();
      applySettingsToUI();
      updateClockTick();
      renderHome();
      renderFavoritesTab();
      renderOfflineTab();
      renderProfileTab();
    });

    document.getElementById('view-toggle-btn').addEventListener('click', () => {
      const next = getEffectiveView() === 'grid' ? 'list' : 'grid';
      state.viewMode = next;
      localStorage.setItem(LS_KEYS.VIEW, next);
      applySettingsToUI();
      renderHome();
      if (state.activeTab === 'favorites') renderFavoritesTab();
      if (state.activeTab === 'offline') renderOfflineTab();
    });

    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      const next = getEffectiveThemeMode() === 'dark' ? 'light' : 'dark';
      state.themeOverride = next;
      localStorage.setItem(LS_KEYS.THEME, next);
      applyTheme();
      renderProfileTab();
    });

    // Notice Marquee pause on touch
    const marqueeViewport = document.getElementById('notice-marquee-viewport');
    marqueeViewport.addEventListener('touchstart', () => marqueeViewport.classList.add('paused'), { passive: true });
    marqueeViewport.addEventListener('touchend', () => marqueeViewport.classList.remove('paused'));
    document.getElementById('notice-manage-shortcut').addEventListener('click', openManageNoticesSheet);

    // Search Input (debounced)
    let searchTimer = null;
    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.searchQuery = searchInput.value.trim();
        loadCurrentFolder();
      }, 360);
    });

    const clearSearchAction = () => {
      searchInput.value = '';
      state.searchQuery = '';
      loadCurrentFolder();
    };
    document.getElementById('search-clear-btn').addEventListener('click', clearSearchAction);
    document.getElementById('search-reset-link').addEventListener('click', clearSearchAction);

    // Sort Select
    document.getElementById('sort-select').addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderHome();
    });

    // Breadcrumbs Delegation
    document.getElementById('breadcrumbs').addEventListener('click', (e) => {
      const crumb = e.target.closest('[data-crumb-id]');
      if (!crumb) return;
      state.currentFolderId = crumb.getAttribute('data-crumb-id') || '';
      loadCurrentFolder();
    });

    // Favorites Refresh
    document.getElementById('favs-refresh-btn').addEventListener('click', () => {
      refreshAllItemsForFavorites(false);
    });

    // Profile Preference Segmented Controls (delegated)
    document.getElementById('profile-content').addEventListener('click', (e) => {
      const langBtn = e.target.closest('[data-set-lang]');
      if (langBtn) {
        state.lang = langBtn.getAttribute('data-set-lang');
        localStorage.setItem(LS_KEYS.LANG, state.lang);
        applyLanguageStrings();
        applySettingsToUI();
        updateClockTick();
        renderHome();
        renderProfileTab();
        return;
      }

      const themeBtn = e.target.closest('[data-set-theme]');
      if (themeBtn) {
        const val = themeBtn.getAttribute('data-set-theme');
        if (val === 'auto') {
          localStorage.removeItem(LS_KEYS.THEME);
          state.themeOverride = '';
        } else {
          localStorage.setItem(LS_KEYS.THEME, val);
          state.themeOverride = val;
        }
        applyTheme();
        renderProfileTab();
        return;
      }

      const viewBtn = e.target.closest('[data-set-view]');
      if (viewBtn) {
        const val = viewBtn.getAttribute('data-set-view');
        state.viewMode = val;
        localStorage.setItem(LS_KEYS.VIEW, val);
        applySettingsToUI();
        renderHome();
        renderProfileTab();
        return;
      }

      const clockBtn = e.target.closest('[data-set-clock]');
      if (clockBtn) {
        const val = clockBtn.getAttribute('data-set-clock');
        state.clockLocalOverride = val;
        localStorage.setItem(LS_KEYS.CLOCK_LOCAL, val);
        applySettingsToUI();
        renderProfileTab();
      }
    });

    // Library & Favorites Card Action Delegation
    const handleCardInteractions = async (e) => {
      const openHomeSimBtn = e.target.closest('[data-open-home-sim-folder]');
      if (openHomeSimBtn) {
        const simFolder = findHomeSimFolderById(openHomeSimBtn.getAttribute('data-open-home-sim-folder'));
        if (simFolder) {
          window.dispatchEvent(
            new CustomEvent('lib:open-home-sim-folder', { detail: { folder: simFolder } })
          );
        }
        return;
      }

      const openHomeScriptBtn = e.target.closest('[data-open-home-script-folder]');
      if (openHomeScriptBtn) {
        const scriptFolder = findHomeScriptFolderById(
          openHomeScriptBtn.getAttribute('data-open-home-script-folder')
        );
        if (scriptFolder) {
          window.dispatchEvent(
            new CustomEvent('lib:open-home-script-folder', { detail: { folder: scriptFolder } })
          );
        }
        return;
      }

      const openFolderBtn = e.target.closest('[data-open-folder]');
      if (openFolderBtn) {
        state.currentFolderId = openFolderBtn.getAttribute('data-open-folder') || '';
        state.searchQuery = '';
        document.getElementById('search-input').value = '';
        loadCurrentFolder();
        return;
      }

      const openItemBtn = e.target.closest('[data-open-item]');
      if (openItemBtn) {
        const item = findItemById(openItemBtn.getAttribute('data-open-item'));
        openItem(item, false);
        return;
      }

      const openOfflineBtn = e.target.closest('[data-open-offline]');
      if (openOfflineBtn) {
        const item = findItemById(openOfflineBtn.getAttribute('data-open-offline'));
        openItem(item, true);
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;

      const action = actionBtn.getAttribute('data-action');
      const id = actionBtn.getAttribute('data-id');

      if (action === 'toggle-fav') {
        toggleFavorite(id);
      } else if (action === 'toggle-offline') {
        toggleOfflineSave(findItemById(id));
      } else if (action === 'download-item') {
        downloadItem(findItemById(id), false);
      } else if (action === 'download-offline') {
        downloadItem(findItemById(id), true);
      } else if (action === 'remove-offline') {
        await OfflineDB.deleteFile(id);
        await refreshOfflineIndex();
        showToast(t('offlineRemovedToast'));
        renderOfflineTab();
        renderHome();
      } else if (action === 'share-item') {
        shareItem(findItemById(id));
      } else if (action === 'pin-item') {
        await apiPost('togglePinItem', { id });
        await loadCurrentFolder();
      } else if (action === 'pin-folder') {
        await apiPost('togglePinFolder', { id });
        await loadCurrentFolder();
      } else if (action === 'item-menu') {
        openItemMenuSheet(findItemById(id));
      } else if (action === 'folder-menu') {
        openFolderMenuSheet(findFolderById(id));
      } else if (action === 'home-sim-folder-menu') {
        openHomeSimFolderMenuSheet(findHomeSimFolderById(id));
      } else if (action === 'home-script-folder-menu') {
        openHomeScriptFolderMenuSheet(findHomeScriptFolderById(id));
      }
    };

    document.getElementById('library-content').addEventListener('click', handleCardInteractions);
    document.getElementById('favorites-content').addEventListener('click', handleCardInteractions);
    document.getElementById('offline-content').addEventListener('click', handleCardInteractions);

    // Admin FAB
    document.getElementById('admin-fab').addEventListener('click', openAddContentSheet);

    // Sheet Backdrop & Close
    document.getElementById('sheet-close-btn').addEventListener('click', closeSheet);
    document.getElementById('sheet-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'sheet-backdrop') closeSheet();
    });

    // PDF Viewer Controls
    document.getElementById('pdf-close-btn').addEventListener('click', closePdfViewer);
    document.getElementById('pdf-fullscreen-btn').addEventListener('click', () => {
      setViewerFullscreen(document.getElementById('pdf-viewer'));
    });
    document.getElementById('pdf-fs-exit-btn').addEventListener('click', () => {
      setViewerFullscreen(document.getElementById('pdf-viewer'), false);
    });
    document.getElementById('pdf-download-btn').addEventListener('click', () => {
      if (pdfState.item) downloadItem(pdfState.item, pdfState.fromOffline);
    });
    const goPdfPrev = () => {
      if (pdfState.pageNum > 1) {
        pdfState.pageNum--;
        renderPdfPage({ resetScroll: true });
      }
    };
    const goPdfNext = () => {
      if (pdfState.pageNum < pdfState.totalPages) {
        pdfState.pageNum++;
        renderPdfPage({ resetScroll: true });
      }
    };
    document.getElementById('pdf-prev-btn').addEventListener('click', goPdfPrev);
    document.getElementById('pdf-fs-prev-btn').addEventListener('click', goPdfPrev);
    document.getElementById('pdf-next-btn').addEventListener('click', goPdfNext);
    document.getElementById('pdf-fs-next-btn').addEventListener('click', goPdfNext);
    document.getElementById('pdf-zoom-in').addEventListener('click', () => stepPdfZoom(0.25));
    document.getElementById('pdf-zoom-out').addEventListener('click', () => stepPdfZoom(-0.25));
    document.getElementById('pdf-zoom-reset').addEventListener('click', resetPdfToFitWidth);
    bindPdfGestures();

    // Image Viewer Controls
    document.getElementById('img-close-btn').addEventListener('click', closeImageViewer);
    document.getElementById('img-fullscreen-btn').addEventListener('click', () => {
      setViewerFullscreen(document.getElementById('image-viewer'));
    });
    document.getElementById('img-fs-exit-btn').addEventListener('click', () => {
      setViewerFullscreen(document.getElementById('image-viewer'), false);
    });
    document.getElementById('img-prev-btn').addEventListener('click', () => stepViewerImage(-1));
    document.getElementById('img-next-btn').addEventListener('click', () => stepViewerImage(1));
    document.getElementById('img-download-btn').addEventListener('click', () => {
      const current = imgState.list[imgState.index];
      if (current) downloadItem(current, imgState.fromOffline);
    });
    document.getElementById('img-zoom-in').addEventListener('click', () => {
      imgState.scale = Math.min(4.5, +(imgState.scale + 0.5).toFixed(2));
      applyImageTransform(true);
    });
    document.getElementById('img-zoom-out').addEventListener('click', () => {
      imgState.scale = Math.max(1, +(imgState.scale - 0.5).toFixed(2));
      if (imgState.scale <= 1.02) {
        imgState.scale = 1;
        imgState.panX = 0;
        imgState.panY = 0;
      }
      applyImageTransform(true);
    });
    document.getElementById('img-zoom-reset').addEventListener('click', () => {
      imgState.scale = 1;
      imgState.panX = 0;
      imgState.panY = 0;
      applyImageTransform(true);
    });
    bindImageGestures();

    // Video Viewer Controls
    document.getElementById('vid-close-btn').addEventListener('click', closeVideoViewer);
    document.getElementById('vid-fullscreen-btn').addEventListener('click', () => {
      setViewerFullscreen(document.getElementById('video-viewer'));
    });
    document.getElementById('vid-fs-exit-btn').addEventListener('click', () => {
      setViewerFullscreen(document.getElementById('video-viewer'), false);
    });
    document.getElementById('vid-download-btn').addEventListener('click', () => {
      if (vidState.item) downloadItem(vidState.item, vidState.fromOffline);
    });
    document.getElementById('vid-speed-select').addEventListener('change', (e) => {
      const videoEl = document.getElementById('video-player-el');
      videoEl.playbackRate = parseFloat(e.target.value) || 1;
    });

    document.addEventListener('fullscreenchange', handleNativeFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleNativeFullscreenChange);

    // Online / Offline Connectivity Banner
    const syncOnlineBanner = () => {
      document.getElementById('offline-banner').classList.toggle('hidden', navigator.onLine);
    };
    window.addEventListener('online', syncOnlineBanner);
    window.addEventListener('offline', syncOnlineBanner);
    syncOnlineBanner();

    // System Theme Listener
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', applyTheme);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(applyTheme);
      }
    }

    // PWA Install Prompt Events
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      if (state.activeTab === 'profile') renderProfileTab();
    });
    window.addEventListener('appinstalled', () => {
      state.deferredInstallPrompt = null;
      state.isStandalone = true;
      renderProfileTab();
    });
  }

  /* ------------------------------------------------------------------------
   * 21. Service Worker Registration & App Bootstrap
   * ------------------------------------------------------------------------ */
  function isNativeCapacitorApp() {
    try {
      const cap = window.Capacitor;
      return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
    } catch (e) {
      return false;
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      if (isNativeCapacitorApp()) {
        navigator.serviceWorker.getRegistrations()
          .then((regs) => regs.forEach((r) => r.unregister().catch(() => {})))
          .catch(() => {});
        return;
      }
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        try {
          if (!sessionStorage.getItem('swRefreshedOnce')) {
            refreshing = true;
            sessionStorage.setItem('swRefreshedOnce', '1');
            window.location.reload();
          }
        } catch (e) {}
      });
      const doRegister = () => {
        navigator.serviceWorker
          .register('./sw.js')
          .then((reg) => {
            reg.update().catch(() => {});
          })
          .catch(() => {});
      };
      if (document.readyState === 'complete') {
        doRegister();
      } else {
        window.addEventListener('load', doRegister);
      }
    }
  }

  function dismissSplashScreen() {
    const splash = document.getElementById('splash-screen');
    if (!splash || splash.classList.contains('splash-hide')) return;
    splash.classList.add('splash-hide');
    setTimeout(() => {
      if (splash.parentNode) splash.remove();
    }, 460);
  }

  async function init() {
    const splashEl = document.getElementById('splash-screen');
    if (splashEl) {
      splashEl.addEventListener('click', dismissSplashScreen);
    }
    const minSplashDelay = new Promise((resolve) => setTimeout(resolve, 1400));
    const maxSplashFailsafe = setTimeout(dismissSplashScreen, 3200);

    try {
      registerServiceWorker();
      applyLanguageStrings();
      applySettingsToUI();
      syncAdminUI();
      bindEvents();

      // Live 1-second digital clock
      updateClockTick();
      setInterval(updateClockTick, 1000);

      // Refresh notices every 60 seconds
      setInterval(() => fetchNotices(true), 60000);

      // Load offline IndexedDB index right away
      await refreshOfflineIndex();

      // Check API URL configuration
      const apiUrl = getApiUrl();
      if (isPlaceholderApiUrl(apiUrl)) {
        document.getElementById('app-shell').classList.add('hidden');
        document.getElementById('setup-screen').classList.remove('hidden');
        document.getElementById('setup-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const entered = document.getElementById('setup-api-input').value.trim();
          if (!entered.startsWith('https://')) {
            showToast(t('invalidHttps'), 'error');
            return;
          }
          try {
            localStorage.setItem(LS_KEYS.API_URL, entered);
          } catch (err) {}
          document.getElementById('setup-screen').classList.add('hidden');
          document.getElementById('app-shell').classList.remove('hidden');
          loadInitialData();
        });
        await minSplashDelay;
        return;
      }

      const initialLoadPromise = loadInitialData();
      await Promise.race([
        Promise.all([initialLoadPromise, minSplashDelay]),
        new Promise((resolve) => setTimeout(resolve, 2800))
      ]);
    } finally {
      clearTimeout(maxSplashFailsafe);
      dismissSplashScreen();
    }

    // Handle shared item deep-link (?item=...)
    const params = new URLSearchParams(window.location.search);
    const sharedItemId = params.get('item');
    if (sharedItemId) {
      const found = findItemById(sharedItemId);
      if (found) {
        openItem(found, false);
      } else {
        try {
          const allRes = await apiGet('listItems', {}, { silent: true });
          if (allRes && Array.isArray(allRes.items)) {
            state.allItems = allRes.items;
            const target = allRes.items.find((i) => String(i.id) === String(sharedItemId));
            if (target) openItem(target, false);
          }
        } catch (e) {}
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
