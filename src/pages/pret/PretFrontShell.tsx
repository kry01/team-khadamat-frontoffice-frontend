import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { extractFrontPretError, pretFrontApi } from '../../api/pret/pretFrontApi';
import type { CatalogPrestation, MemberDemandeSummary, MemberProfile } from '../../model/pret/pretFrontTypes';
import { PretIcon, type PretFrontIconName } from './PretIcon';
import { formatDh, getInitials } from './pretFrontUtils';
import '../../css/pret/pretFront.css';

const PROJET_1_LOGIN_URL = import.meta.env.VITE_PROJET_1_LOGIN_URL;

interface PretFrontContextValue {
    profile: MemberProfile | null;
    catalog: CatalogPrestation[];
    demandes: MemberDemandeSummary[];
    loading: boolean;
    error: string | null;
    refreshAll: () => Promise<void>;
}

const PretFrontContext = createContext<PretFrontContextValue>({
    profile: null,
    catalog: [],
    demandes: [],
    loading: true,
    error: null,
    refreshAll: async () => {},
});

export function usePretFront(): PretFrontContextValue {
    return useContext(PretFrontContext);
}

interface SidebarNavItem {
    to: string;
    label: string;
    icon: PretFrontIconName;
    end?: boolean;
    badgeCount?: number;
    badgeTone?: 'pink' | 'navy';
}

export const PretFrontLayout: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, logout } = useAuth();

    const [profile, setProfile] = useState<MemberProfile | null>(null);
    const [catalog, setCatalog] = useState<CatalogPrestation[]>([]);
    const [demandes, setDemandes] = useState<MemberDemandeSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement | null>(null);

    const refreshAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [prof, items, reqs] = await Promise.all([
                pretFrontApi.getProfile(),
                pretFrontApi.getCatalog(),
                pretFrontApi.listMyDemandes(),
            ]);
            setProfile(prof);
            setCatalog(Array.isArray(items) ? items : []);
            setDemandes(Array.isArray(reqs) ? reqs : []);
        } catch (err) {
            setError(extractFrontPretError(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshAll();
    }, [refreshAll]);

    useEffect(() => {
        setMobileMenuOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        const handleOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const handleLogout = async () => {
        setDropdownOpen(false);
        await logout();
        if (PROJET_1_LOGIN_URL) {
            window.location.replace(PROJET_1_LOGIN_URL);
        }
    };

    const actionNeededCount = useMemo(
        () =>
            demandes.filter((d) =>
                ['RESCAN_DOC', 'UPLOAD_PHASE2_DOC'].includes((d.expectedMemberAction || '').toUpperCase())
            ).length,
        [demandes]
    );

    const navItems: SidebarNavItem[] = useMemo(
        () => [
            { to: '/pret', label: 'Tableau de bord', icon: 'grid', end: true },
            {
                to: '/pret/prestations',
                label: 'Prestations Prêts & Dons',
                icon: 'layers',
                badgeCount: catalog.length > 0 ? catalog.length : undefined,
                badgeTone: 'navy',
            },
            {
                to: '/pret/mes-demandes',
                label: 'Mes demandes',
                icon: 'file',
                badgeCount: actionNeededCount > 0 ? actionNeededCount : demandes.length > 0 ? demandes.length : undefined,
                badgeTone: actionNeededCount > 0 ? 'pink' : 'navy',
            },
            { to: '/pret/simulation', label: 'Simulateur', icon: 'chart' },
        ],
        [catalog.length, demandes.length, actionNeededCount]
    );

    const breadcrumbTrail = useMemo(() => {
        const p = location.pathname;
        const items: { label: string; to?: string }[] = [
            { label: 'Espace Personnel', to: '/espace-personnel' },
            { label: 'Prêts & Dons', to: '/pret' },
        ];
        if (p === '/pret' || p === '/pret/') {
            items[items.length - 1] = { label: 'Tableau de bord' };
        } else if (p.startsWith('/pret/prestations/')) {
            items.push({ label: 'Prestations', to: '/pret/prestations' });
            items.push({ label: 'Détail de la prestation' });
        } else if (p.startsWith('/pret/prestations')) {
            items.push({ label: 'Prestations Prêts & Dons' });
        } else if (p.startsWith('/pret/demande/')) {
            items.push({ label: 'Prestations', to: '/pret/prestations' });
            items.push({ label: 'Nouvelle demande' });
        } else if (p.startsWith('/pret/mes-demandes/')) {
            items.push({ label: 'Mes demandes', to: '/pret/mes-demandes' });
            items.push({ label: 'Suivi du dossier' });
        } else if (p.startsWith('/pret/mes-demandes')) {
            items.push({ label: 'Mes demandes' });
        } else if (p.startsWith('/pret/simulation')) {
            items.push({ label: 'Simulateur' });
        }
        return items;
    }, [location.pathname]);

    const displayName = profile?.fullName || user?.matricule || 'Adhérent';
    const matricule = profile?.matricule || user?.matricule || '';
    const populationLabel = profile
        ? `${profile.population === 'RETIRED' ? 'Retraité' : 'Actif'} · ${profile.gradeLabel || 'Adhérent'}`
        : 'Espace adhérent';

    const ctxValue = useMemo(
        () => ({ profile, catalog, demandes, loading, error, refreshAll }),
        [profile, catalog, demandes, loading, error, refreshAll]
    );

    return (
        <PretFrontContext.Provider value={ctxValue}>
            <div className="pfo-app">
                {/* Top Header */}
                <header className="pfo-header">
                    <div className="pfo-header-left">
                        <button
                            type="button"
                            className="pfo-menu-toggle"
                            aria-label="Ouvrir le menu"
                            onClick={() => setMobileMenuOpen((v) => !v)}
                        >
                            <PretIcon name={mobileMenuOpen ? 'close' : 'menu'} size={20} />
                        </button>

                        <div
                            className="pfo-brand"
                            role="button"
                            tabIndex={0}
                            onClick={() => navigate('/pret')}
                            onKeyDown={(e) => e.key === 'Enter' && navigate('/pret')}
                        >
                            <img src="/images/logo-fos.png" alt="FOS-MEF" />
                            <div className="pfo-brand-text">
                                <strong>FOS-MEF · Prêts &amp; Dons</strong>
                                <span>PORTAIL KHADAMAT · ESPACE ADHÉRENT</span>
                            </div>
                        </div>
                    </div>

                    <div className="pfo-header-right">
                        <Link to="/espace-personnel" className="pfo-btn secondary small">
                            <PretIcon name="home" size={15} />
                            <span>Espace Personnel</span>
                        </Link>

                        <div className="pfo-user-menu" ref={dropdownRef}>
                            <button
                                type="button"
                                className="pfo-user-trigger"
                                onClick={() => setDropdownOpen((v) => !v)}
                                aria-expanded={dropdownOpen}
                                aria-haspopup="true"
                            >
                                <span className="pfo-avatar">{getInitials(displayName)}</span>
                                <span className="pfo-user-meta">
                                    <strong>{displayName}</strong>
                                    <small>{matricule ? `PPR ${matricule}` : populationLabel}</small>
                                </span>
                                <PretIcon name="chevronDown" size={16} />
                            </button>

                            {dropdownOpen && (
                                <div className="pfo-dropdown" role="menu">
                                    <div className="pfo-dropdown-head">
                                        <strong>{displayName}</strong>
                                        <small>{populationLabel}</small>
                                        {matricule && <small>Matricule PPR : {matricule}</small>}
                                    </div>
                                    <button
                                        type="button"
                                        className="pfo-dropdown-item"
                                        onClick={() => {
                                            setDropdownOpen(false);
                                            navigate('/profile', { state: { matricule } });
                                        }}
                                    >
                                        <PretIcon name="user" size={16} />
                                        <span>Mon Profil</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="pfo-dropdown-item"
                                        onClick={() => {
                                            setDropdownOpen(false);
                                            navigate('/espace-personnel');
                                        }}
                                    >
                                        <PretIcon name="home" size={16} />
                                        <span>Toutes les prestations Khadamat</span>
                                    </button>
                                    <div className="pfo-dropdown-sep" />
                                    <button
                                        type="button"
                                        className="pfo-dropdown-item danger"
                                        onClick={handleLogout}
                                    >
                                        <PretIcon name="logout" size={16} />
                                        <span>Déconnexion</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {/* Body: Left Sidebar + Content Canvas */}
                <div className="pfo-body">
                    <div
                        className={`pfo-sidebar-backdrop${mobileMenuOpen ? ' open' : ''}`}
                        onClick={() => setMobileMenuOpen(false)}
                    />
                    <aside className={`pfo-sidebar${mobileMenuOpen ? ' open' : ''}`}>
                        <div className="pfo-identity">
                            <span className="pfo-avatar">{getInitials(displayName)}</span>
                            <div className="pfo-identity-text">
                                <strong title={displayName}>{displayName}</strong>
                                <small>{populationLabel}</small>
                            </div>
                        </div>

                        <div className="pfo-side-group">Mon espace Prêts &amp; Dons</div>
                        <nav className="pfo-side-nav" aria-label="Navigation Prêts et Dons">
                            {navItems.map((item) => (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.end}
                                    className={({ isActive }) => `pfo-side-link${isActive ? ' active' : ''}`}
                                >
                                    <PretIcon name={item.icon} size={18} />
                                    <span>{item.label}</span>
                                    {item.badgeCount !== undefined && (
                                        <span
                                            className={`pfo-pill-count${
                                                item.badgeTone === 'navy' ? ' navy' : ''
                                            }`}
                                        >
                                            {item.badgeCount}
                                        </span>
                                    )}
                                </NavLink>
                            ))}
                        </nav>

                        <div className="pfo-sidebar-bottom">
                            <button
                                type="button"
                                className="pfo-side-link"
                                onClick={() => navigate('/profile', { state: { matricule } })}
                            >
                                <PretIcon name="user" size={18} />
                                <span>Mon Profil</span>
                            </button>
                            <Link to="/espace-personnel" className="pfo-side-link">
                                <PretIcon name="home" size={18} />
                                <span>Retour à l’Espace Personnel</span>
                            </Link>
                        </div>
                    </aside>

                    <main id="pfo-main" className="pfo-main">
                        <nav className="pfo-crumbs" aria-label="Fil d'Ariane">
                            {breadcrumbTrail.map((crumb, idx) => (
                                <React.Fragment key={`${crumb.label}-${idx}`}>
                                    {idx > 0 && <PretIcon name="chevron" size={13} />}
                                    {crumb.to ? (
                                        <Link to={crumb.to}>{crumb.label}</Link>
                                    ) : (
                                        <span className="current">{crumb.label}</span>
                                    )}
                                </React.Fragment>
                            ))}
                        </nav>

                        <Outlet />
                    </main>
                </div>
            </div>
        </PretFrontContext.Provider>
    );
};

export { formatDh };
