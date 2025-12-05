'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';

interface JitsiCallProps {
  roomName: string;
  userDisplayName: string;
  onClose: () => void;
}

export default function JitsiCall({ roomName, userDisplayName, onClose }: JitsiCallProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const jitsiContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLoaded && jitsiContainerRef.current) {
      // Load Jitsi Meet API
      const script = document.createElement('script');
      script.src = 'https://8x8.vc/external_api.js';
      script.async = true;
      script.onload = () => {
        if (window.JitsiMeetExternalAPI && jitsiContainerRef.current) {
          const domain = process.env.NEXT_PUBLIC_JITSI_DOMAIN || 'meet.jit.si';
          const options = {
            roomName: roomName,
            width: '100%',
            height: '100%',
            parentNode: jitsiContainerRef.current,
            userInfo: {
              displayName: userDisplayName,
            },
            configOverwrite: {
              startWithAudioMuted: false,
              startWithVideoMuted: false,
            },
            interfaceConfigOverwrite: {
              TOOLBAR_BUTTONS: [
                'microphone',
                'camera',
                'closedcaptions',
                'desktop',
                'fullscreen',
                'fodeviceselection',
                'hangup',
                'profile',
                'chat',
                'recording',
                'livestreaming',
                'settings',
                'raisehand',
                'videoquality',
                'filmstrip',
                'invite',
                'feedback',
                'stats',
                'shortcuts',
                'tileview',
                'videobackgroundblur',
                'download',
                'help',
                'mute-everyone',
                'security',
              ],
            },
          };

          const api = new window.JitsiMeetExternalAPI(domain, options);
          setIsLoaded(true);

          api.addEventListener('readyToClose', () => {
            onClose();
          });
        }
      };
      document.body.appendChild(script);

      return () => {
        if (script.parentNode) {
          script.parentNode.removeChild(script);
        }
      };
    }
  }, [isLoaded, roomName, userDisplayName, onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-black">
      <div className="absolute top-4 right-4 z-10">
        <Button onClick={onClose} variant="destructive">
          Close Call
        </Button>
      </div>
      <div ref={jitsiContainerRef} className="w-full h-full" />
    </div>
  );
}

declare global {
  interface Window {
    JitsiMeetExternalAPI: any;
  }
}

