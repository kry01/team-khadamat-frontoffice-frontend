import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BiArrowBack } from 'react-icons/bi';
import { useAuth } from '../../contexts/AuthContext';
import { pretFrontApi } from '../../api/pret/pretFrontApi';
import type { MemberProfile } from '../../model/pret/pretFrontTypes';
import '../../css/EstivageDetails.css';
import '../../css/pret/pretFront.css';

const PROJET_1_LOGIN_URL = import.meta.env.VITE_PROJET_1_LOGIN_URL;

interface PretFrontShellProps {
    title: string;
    subtitle?: string;
    backTo?: string;
    backLabel?: string;
    headerRight?: React.ReactNode;
    children: React.ReactNode;
}

export const PretFrontShell: React.FC<PretFrontShellProps> = ({
    title,
    subtitle,
    backTo = '/espace-personnel',
    backLabel = 'Retour',
    headerRight,
    children,
}) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, logout } = useAuth();
    const [profile, setProfile] = useState<MemberProfile | null>(null);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement | null>(null);

    const isCatalog = location.pathname === '/pret' || location.pathname.startsWith('/pret/demande');
    const isTracking = location.pathname.startsWith('/pret/mes-demandes');

    useEffect(() => {
        let active = true;
        pretFrontApi
            .getProfile()
            .then((p) => {
                if (active) setProfile(p);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleLogout = async () => {
        setIsDropdownOpen(false);
        await logout();
        if (PROJET_1_LOGIN_URL) {
            window.location.replace(PROJET_1_LOGIN_URL);
        }
    };

    const displayName = profile?.fullName || user?.matricule || 'Utilisateur';
    const matricule = profile?.matricule || user?.matricule || '';

    return (
        <div className="estivage-details" style={{ minHeight: '100vh', paddingBottom: 48 }}>
            {/* Exact same User Info Bar as Estivage & other Khadamat Front-Office pages */}
            <div id="userInfoBar" className="user-info-bar">
                <div className="container d-flex justify-content-between align-items-center">
                    <div
                        className="logo-section"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate('/espace-personnel')}
                    >
                        <strong>
                            <img src="/images.jpeg" className="logo-img" alt="FOS Logo" />
                        </strong>
                    </div>

                    <button
                        type="button"
                        className="btn btn-dashboard"
                        onClick={() => navigate('/espace-personnel')}
                    >
                        <strong>Tableau de bord</strong>
                    </button>

                    <div className="user-menu-container" ref={dropdownRef}>
                        <button
                            type="button"
                            className="btn btn-user-profile"
                            onClick={(e) => {
                                e.stopPropagation();
                                setIsDropdownOpen((prev) => !prev);
                            }}
                            aria-expanded={isDropdownOpen}
                            aria-haspopup="true"
                        >
                            <div className="user-info">
                                <span className="user-name">{displayName}</span>
                            </div>
                            <div className="user-avatar">
                                <i className="bi bi-person-circle"></i>
                            </div>
                            <div className={`dropdown-arrow ${isDropdownOpen ? 'open' : ''}`}>
                                <i className="bi bi-chevron-down"></i>
                            </div>
                        </button>

                        <div
                            className={`dropdown-menu ${isDropdownOpen ? 'show' : ''}`}
                            style={{
                                display: isDropdownOpen ? 'block' : 'none',
                                position: 'absolute',
                                top: 'calc(100% + 10px)',
                                right: 0,
                                zIndex: 9999,
                            }}
                        >
                            <div className="dropdown-header">
                                <div className="user-avatar-large">
                                    <i className="bi bi-person-circle"></i>
                                </div>
                                <div className="user-details">
                                    <div className="user-detail-name">{displayName}</div>
                                    <div className="user-detail-matricule">{matricule}</div>
                                </div>
                            </div>
                            <div className="dropdown-divider"></div>
                            <button
                                type="button"
                                className="dropdown-item"
                                onClick={() => {
                                    setIsDropdownOpen(false);
                                    navigate('/profile', { state: { matricule } });
                                }}
                            >
                                <i className="bi bi-person me-2"></i>
                                <span>Mon Profil</span>
                                <i className="bi bi-chevron-right arrow-right"></i>
                            </button>
                            <div className="dropdown-divider"></div>
                            <button type="button" className="dropdown-item logout-item" onClick={handleLogout}>
                                <i className="bi bi-box-arrow-right me-2"></i>
                                <span>Déconnexion</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Same clean page header strip as Estivage */}
            <div className="estivage-header">
                <div className="container d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div>
                        <h1 style={{ margin: 0 }}>{title}</h1>
                        {subtitle && (
                            <div style={{ fontSize: 13.5, color: '#5c6e80', marginTop: 4 }}>{subtitle}</div>
                        )}
                    </div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                        <button
                            type="button"
                            className={`pfo-nav-link${isCatalog ? ' active' : ''}`}
                            onClick={() => navigate('/pret')}
                        >
                            <i className="bi bi-grid me-1" /> Catalogue Prêts &amp; Dons
                        </button>
                        <button
                            type="button"
                            className={`pfo-nav-link${isTracking ? ' active' : ''}`}
                            onClick={() => navigate('/pret/mes-demandes')}
                        >
                            <i className="bi bi-file-earmark-text me-1" /> Mes demandes
                        </button>
                        {headerRight}
                        <button
                            type="button"
                            className="btn btn-sm back-button"
                            onClick={() => navigate(backTo)}
                        >
                            <BiArrowBack /> {backLabel}
                        </button>
                    </div>
                </div>
            </div>

            <main className="container" style={{ marginTop: 22 }}>
                {children}
            </main>
        </div>
    );
};

export function formatDh(val: number | string | null | undefined): string {
    if (val === null || val === undefined || val === '') return '—';
    const num = Number(val);
    if (Number.isNaN(num)) return '—';
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(num)} DH`;
}
