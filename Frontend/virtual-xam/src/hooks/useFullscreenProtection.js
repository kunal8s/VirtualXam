// Production-level fullscreen protection and anti-cheating detection
import { useState, useEffect, useRef, useCallback } from 'react';

export const useFullscreenProtection = (onViolation, onAutoSubmit) => {
  const [violationCount, setViolationCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');
  const containerRef = useRef(null);
  const violationTimeoutRef = useRef(null);
  const warningTimeoutRef = useRef(null);
  const tabSwitchCountRef = useRef(0);
  const lastTabSwitchTimeRef = useRef(0);
  const isDocumentVisibleRef = useRef(true);

  const MAX_VIOLATIONS = 3;
  const WARNING_DURATION = 3000; // 3 seconds
  const TAB_SWITCH_THRESHOLD = 500; // 500ms to detect tab switch

  // Enter fullscreen mode
  const enterFullscreen = useCallback(async () => {
    try {
      const element = containerRef.current || document.documentElement;
      
      if (element.requestFullscreen) {
        await element.requestFullscreen();
      } else if (element.webkitRequestFullscreen) {
        await element.webkitRequestFullscreen();
      } else if (element.mozRequestFullScreen) {
        await element.mozRequestFullScreen();
      } else if (element.msRequestFullscreen) {
        await element.msRequestFullscreen();
      }
      
      setIsFullscreen(true);
    } catch (error) {
      console.error('Error entering fullscreen:', error);
      // If fullscreen fails, still continue (some browsers may block it)
    }
  }, []);

  // Exit fullscreen mode
  const exitFullscreen = useCallback(async () => {
    try {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        await document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        await document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        await document.msExitFullscreen();
      }
      
      setIsFullscreen(false);
    } catch (error) {
      console.error('Error exiting fullscreen:', error);
    }
  }, []);

  // Handle violation
  const handleViolation = useCallback((type, details = {}) => {
    const newCount = violationCount + 1;
    setViolationCount(newCount);

    let message = '';
    if (newCount === 1) {
      message = '⚠️ WARNING 1/3: You attempted to exit fullscreen mode. This is not allowed during the test.';
    } else if (newCount === 2) {
      message = '⚠️ WARNING 2/3: Second violation detected. One more violation will result in automatic test submission.';
    } else if (newCount >= MAX_VIOLATIONS) {
      message = '❌ FINAL WARNING: Maximum violations reached. Test will be submitted automatically.';
    }

    setWarningMessage(message);
    setShowWarning(true);

    // Clear existing timeout
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current);
    }

    // Hide warning after duration
    warningTimeoutRef.current = setTimeout(() => {
      setShowWarning(false);
      setWarningMessage('');
      
      // Re-enter fullscreen after warning
      if (newCount < MAX_VIOLATIONS) {
        enterFullscreen();
      }
    }, WARNING_DURATION);

    // Report violation
    if (onViolation) {
      onViolation({
        count: newCount,
        type, // 'esc', 'fullscreen-exit', 'tab-switch', 'window-blur'
        timestamp: new Date().toISOString(),
        ...details
      });
    }

    // Auto-submit on 3rd violation
    if (newCount >= MAX_VIOLATIONS) {
      setTimeout(() => {
        if (onAutoSubmit) {
          onAutoSubmit({
            reason: 'maximum_violations',
            violationCount: newCount,
            violations: [
              { type, timestamp: new Date().toISOString(), ...details }
            ]
          });
        }
      }, WARNING_DURATION + 500); // Submit after warning is shown
    }
  }, [violationCount, onViolation, onAutoSubmit, enterFullscreen]);

  // Handle ESC key press
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Prevent ESC key from exiting fullscreen
      if (e.key === 'Escape' || e.keyCode === 27) {
        e.preventDefault();
        e.stopPropagation();
        
        // Check if we're actually in fullscreen
        const isCurrentlyFullscreen = !!(
          document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.mozFullScreenElement ||
          document.msFullscreenElement
        );

        if (isCurrentlyFullscreen) {
          handleViolation('esc', {
            key: 'Escape',
            fullscreenState: true
          });
        } else {
          // If not in fullscreen, try to enter it
          enterFullscreen();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true); // Use capture phase
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [handleViolation, enterFullscreen]);

  // Handle fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      );

      setIsFullscreen(isCurrentlyFullscreen);

      // If fullscreen was exited (and it wasn't by our code)
      if (!isCurrentlyFullscreen && violationCount < MAX_VIOLATIONS) {
        handleViolation('fullscreen-exit', {
          method: 'unknown',
          timestamp: new Date().toISOString()
        });
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [violationCount, handleViolation]);

  // Handle tab/window visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      const isVisible = !document.hidden;
      const now = Date.now();

      // If tab became hidden
      if (!isVisible && isDocumentVisibleRef.current) {
        isDocumentVisibleRef.current = false;
        lastTabSwitchTimeRef.current = now;
        tabSwitchCountRef.current += 1;

        // Detect rapid tab switches (cheating attempt)
        if (tabSwitchCountRef.current > 1) {
          const timeSinceLastSwitch = now - lastTabSwitchTimeRef.current;
          if (timeSinceLastSwitch < TAB_SWITCH_THRESHOLD) {
            // Rapid switching detected
            handleViolation('tab-switch-rapid', {
              switchCount: tabSwitchCountRef.current,
              timeSinceLastSwitch
            });
          } else {
            // Normal tab switch
            handleViolation('tab-switch', {
              switchCount: tabSwitchCountRef.current
            });
          }
        } else {
          // First tab switch
          handleViolation('tab-switch', {
            switchCount: 1
          });
        }
      } else if (isVisible && !isDocumentVisibleRef.current) {
        // Tab became visible again
        isDocumentVisibleRef.current = true;
        const timeHidden = Date.now() - lastTabSwitchTimeRef.current;
        
        // If hidden for too long, it's suspicious
        if (timeHidden > 5000) { // 5 seconds
          handleViolation('tab-switch-long', {
            duration: timeHidden,
            switchCount: tabSwitchCountRef.current
          });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [handleViolation]);

  // Handle window blur (alt-tab, minimize, etc.)
  useEffect(() => {
    const handleBlur = () => {
      if (isDocumentVisibleRef.current) {
        handleViolation('window-blur', {
          timestamp: new Date().toISOString()
        });
      }
    };

    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('blur', handleBlur);
    };
  }, [handleViolation]);

  // Prevent context menu (right-click)
  useEffect(() => {
    const handleContextMenu = (e) => {
      e.preventDefault();
      return false;
    };

    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  // Prevent common keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Prevent F12 (DevTools)
      if (e.key === 'F12' || e.keyCode === 123) {
        e.preventDefault();
        handleViolation('devtools-shortcut', { key: 'F12' });
        return false;
      }

      // Prevent Ctrl+Shift+I (DevTools)
      if (e.ctrlKey && e.shiftKey && e.key === 'I') {
        e.preventDefault();
        handleViolation('devtools-shortcut', { key: 'Ctrl+Shift+I' });
        return false;
      }

      // Prevent Ctrl+Shift+J (Console)
      if (e.ctrlKey && e.shiftKey && e.key === 'J') {
        e.preventDefault();
        handleViolation('devtools-shortcut', { key: 'Ctrl+Shift+J' });
        return false;
      }

      // Prevent Ctrl+U (View Source)
      if (e.ctrlKey && e.key === 'u') {
        e.preventDefault();
        handleViolation('view-source', { key: 'Ctrl+U' });
        return false;
      }

      // Prevent Ctrl+S (Save Page)
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        return false;
      }

      // Prevent Ctrl+P (Print)
      if (e.ctrlKey && e.key === 'p') {
        e.preventDefault();
        return false;
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [handleViolation]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (violationTimeoutRef.current) {
        clearTimeout(violationTimeoutRef.current);
      }
      if (warningTimeoutRef.current) {
        clearTimeout(warningTimeoutRef.current);
      }
      exitFullscreen();
    };
  }, [exitFullscreen]);

  return {
    containerRef,
    isFullscreen,
    showWarning,
    warningMessage,
    violationCount,
    enterFullscreen,
    exitFullscreen,
    MAX_VIOLATIONS
  };
};


