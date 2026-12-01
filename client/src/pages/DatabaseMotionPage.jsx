import React from 'react';
import { Navigate, Link } from 'react-router-dom';

// Simple Motion Graphics Page Component for Database
// Explains: Cloud (MongoDB) vs Local (JSON) and the Store bridge

export default function DatabaseMotionPage() {
    return (
        <div style={{ width: '100vw', height: '100vh', backgroundColor: '#FCFAF7', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
                <Link to="/" style={{ color: '#1C211E', textDecoration: 'none', fontWeight: 'bold' }}>
                    ← Back to Home
                </Link>
                <Link to="/motion" style={{ color: '#B84A27', textDecoration: 'none', marginLeft: '15px', fontWeight: 'bold' }}>
                    | Main Video
                </Link>
            </div>
            <iframe 
                src="/database_motion.html" 
                style={{ width: '100%', height: '100%', border: 'none' }}
                title="CivicPin Database Motion"
            />
        </div>
    );
}
