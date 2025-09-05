import React, { useState, useEffect, useRef, useCallback } from 'react';
import Header from './components/myOutfits/Header';
import HomePage from './components/home/HomePage';
import OutfitGeneratorPage from './components/outfitGenerator/OutfitGeneratorPage';
import MyOutfitsPage from './components/myOutfits/MyOutfitsPage';
import AvaStylistPage from './components/ava/AvaStylistPage';
import ProfilePage from './components/profile/ProfilePage';
import Chatbot from './components/chatbot/Chatbot';
import useLocalStorage from './hooks/useLocalStorage';
import { Outfit, Avatar, User } from './types';
import OutfitDetailModal from './components/myOutfits/OutfitDetailModal';
import { TutorialProvider, useTutorial } from './contexts/TutorialContext';
import { TutorialGuide } from './components/tutorial/TutorialGuide';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import OnboardingModal from './components/onboarding/OnboardingModal';
import Spinner from './components/shared/Spinner';

type Page = 'home' | 'generator' | 'closet' | 'ava' | 'profile';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const FullScreenLoader: React.FC<{ text?: string }> = ({ text = 'Loading...' }) => (
    <div className="fixed inset-0 bg-[#0a0118] flex items-center justify-center z-[9999]">
        <Spinner text={text} />
    </div>
);

const AppContent: React.FC = () => {
    const { user, loading, login } = useAuth();
    const [currentPage, setCurrentPage] = useState<Page>('home');
    const [viewedUserId, setViewedUserId] = useState<string | null>(null);

    const [outfits, setOutfits] = useLocalStorage<Outfit[]>('dripsocial-outfits', []);
    const [avatar, setAvatar] = useLocalStorage<Avatar | null>('dripsocial-avatar', null);
    const [isDevMode, setIsDevMode] = useState(false);
    const [selectedOutfit, setSelectedOutfit] = useState<Outfit | null>(null);

    const [displayedPage, setDisplayedPage] = useState<Page>(currentPage);
    const [animationClass, setAnimationClass] = useState('page-transition-enter');
    
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [isInstallable, setIsInstallable] = useState(false);
    
    const { setPageNavigator } = useTutorial();

    const [toast, setToast] = useState<{ message: string; visible: boolean; type: 'info' | 'error' }>({
        message: '',
        visible: false,
        type: 'info',
    });
    const toastShownRef = useRef(false);

    const showToast = useCallback((message: string, type: 'info' | 'error' = 'info', duration = 8000) => {
        setToast({ message, visible: true, type });
        setTimeout(() => setToast(prev => ({ ...prev, visible: false })), duration);
    }, []);
    
    useEffect(() => {
        const handleError = (e: ErrorEvent) => {
            showToast(`An unexpected error occurred: ${e.message}`, 'error');
        };
        const handleRejection = (e: PromiseRejectionEvent) => {
            showToast(`An unexpected error occurred: ${e.reason?.message || 'Promise rejected'}`, 'error');
        };

        window.addEventListener('error', handleError);
        window.addEventListener('unhandledrejection', handleRejection);

        return () => {
            window.removeEventListener('error', handleError);
            window.removeEventListener('unhandledrejection', handleRejection);
        };
    }, [showToast]);

    useEffect(() => {
        if (currentPage === 'home' && !toastShownRef.current && user?.displayName) {
            toastShownRef.current = true;
            const showTimer = setTimeout(() => {
                showToast(`⭐ Hey ${user.displayName} 👋, scroll down to see your Top 3 Style Picks for today!`);
            }, 2000);
            return () => clearTimeout(showTimer);
        }
    }, [currentPage, user, showToast]);


    useEffect(() => {
        const handleBeforeInstallPrompt = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
            setIsInstallable(true);
        };
        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    }, []);

    useEffect(() => {
        const navigator = (page: Page) => handleNavigate(page);
        setPageNavigator(navigator);
    }, [setPageNavigator]);


    useEffect(() => {
        const preventDefault = (e: Event) => e.preventDefault();
        document.addEventListener('contextmenu', preventDefault);
        document.addEventListener('dblclick', preventDefault);
        document.addEventListener('dragstart', preventDefault);
        return () => {
            document.removeEventListener('contextmenu', preventDefault);
            document.removeEventListener('dblclick', preventDefault);
            document.removeEventListener('dragstart', preventDefault);
        };
    }, []);

    useEffect(() => {
        if (currentPage !== displayedPage) {
            setAnimationClass('page-transition-exit');
            const timer = setTimeout(() => {
                setDisplayedPage(currentPage);
                setAnimationClass('page-transition-enter');
            }, 300);
            return () => clearTimeout(timer);
        }
    }, [currentPage, displayedPage]);
    
    const handleNavigate = (page: Page, userId: string | null = null) => {
        setCurrentPage(page);
        if (page === 'profile') {
            setViewedUserId(userId);
        }
    };
    
    const handleOutfitSaved = (newOutfit: Omit<Outfit, 'id' | 'createdAt'>) => {
        const outfitWithId: Outfit = {
            ...newOutfit,
            id: `outfit-${Date.now()}`,
            createdAt: Date.now(),
        };
        setOutfits(prevOutfits => [outfitWithId, ...prevOutfits]);
        handleNavigate('closet');
    };

    const handleInstallClick = async () => {
        if (!deferredPrompt) return;
        setIsInstallable(false);
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            console.log('User accepted the A2HS prompt');
        } else {
            console.log('User dismissed the A2HS prompt');
        }
        setDeferredPrompt(null);
    };

    if (loading) {
        return <FullScreenLoader text="Loading..." />;
    }

    if (!user || !user.displayName) {
        return <OnboardingModal onComplete={login} />;
    }

    const renderPage = (page: Page) => {
        switch (page) {
            case 'home':
                return <HomePage 
                            onGetStarted={() => handleNavigate('generator')} 
                            userName={user.displayName!} 
                            outfits={outfits}
                            setSelectedOutfit={setSelectedOutfit}
                        />;
            case 'generator':
                return <OutfitGeneratorPage onOutfitSaved={handleOutfitSaved} isDevMode={isDevMode} userName={user.displayName!} styleSignature={user.styleSignature!} />;
            case 'closet':
                return <MyOutfitsPage outfits={outfits} setOutfits={setOutfits} avatar={avatar} setAvatar={setAvatar} isDevMode={isDevMode} setSelectedOutfit={setSelectedOutfit} />;
            case 'ava':
                return <AvaStylistPage userName={user.displayName!} outfits={outfits} isDevMode={isDevMode} />;
            case 'profile':
                return <ProfilePage 
                            key={viewedUserId || user.id} // Re-mount when user changes
                            viewedUserId={viewedUserId}
                            onNavigate={handleNavigate}
                        />;
            default:
                return <HomePage 
                            onGetStarted={() => handleNavigate('generator')} 
                            userName={user.displayName!} 
                            outfits={outfits}
                            setSelectedOutfit={setSelectedOutfit}
                        />;
        }
    };
    
    return (
        <div className="min-h-screen w-full relative">
            <Header 
                currentPage={currentPage} 
                setCurrentPage={handleNavigate} 
                isDevMode={isDevMode} 
                setIsDevMode={setIsDevMode} 
                isInstallable={isInstallable}
                onInstallClick={handleInstallClick}
            />
            <main className={
                displayedPage === 'home'
                ? ''
                : 'pt-24 px-4 sm:px-6 lg:px-8 pb-20 overflow-hidden'
            }>
                <div className={animationClass}>
                    {renderPage(displayedPage)}
                </div>
            </main>
            {currentPage !== 'closet' && <Chatbot outfits={outfits} isDevMode={isDevMode} userName={user.displayName} />}
            
            {selectedOutfit && (
                <OutfitDetailModal 
                    outfit={selectedOutfit} 
                    onClose={() => setSelectedOutfit(null)} 
                    isDevMode={isDevMode}
                    currentUser={user}
                />
            )}
            
            <div
                className={`fixed bottom-0 left-0 right-0 z-[999999] p-[14px] font-bold text-white text-center transition-[transform,opacity] duration-500 ease transform rounded-t-[8px] ${
                    toast.visible
                        ? 'translate-y-0 opacity-100'
                        : 'translate-y-full opacity-0 pointer-events-none'
                } ${toast.type === 'error' ? 'bg-gradient-to-r from-red-500 to-red-700' : 'bg-gradient-to-r from-[#7b2ff7] to-[#f107a3]'}`}
                role="status"
                aria-live="polite"
            >
                {toast.message}
            </div>

            <TutorialGuide />
        </div>
    );
};

const App: React.FC = () => {
    return (
        <AuthProvider>
            <TutorialProvider>
                <AppContent />
            </TutorialProvider>
        </AuthProvider>
    );
};

export default App;
