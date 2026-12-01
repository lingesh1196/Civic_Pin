import React from 'react';
import { Navigate, Link } from 'react-router-dom';

// Simple Motion Graphics Page Component
// This component shows a simple, easy-to-understand motion graphics video/animation
// using basic CSS and JS (no heavy terms)

export default function MotionGraphicsPage() {
    // We can redirect to the HTML file or embed it
    // For a "video using code" feel, we'll use an iframe pointing to the HTML file we just created
    // This keeps it easy and separate from complex React rendering logic
    
    return (
        <div style={{ width: '100vw', height: '100vh', backgroundColor: '#FCFAF7', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
                <Link to="/" style={{ color: '#1C211E', textDecoration: 'none', fontWeight: 'bold' }}>
                    ← Back to Home
                </Link>
            </div>
            <iframe 
                src="/motion_graphics.html" 
                style={{ width: '100%', height: '100%', border: 'none' }}
                title="CivicPin Motion Graphics"
            />
        </div>
    );
}
