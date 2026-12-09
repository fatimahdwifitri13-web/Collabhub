import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { CreatorProfileEditor } from '../influencer/InfluencerProfilePage';

export default function AgencyTalentProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <div className="max-w-3xl mx-auto">
        <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Kembali ke Roster Talent
        </button>
      </div>
      <CreatorProfileEditor targetUserId={id} title="Profil Talent Management" isAgencyView />
    </div>
  );
}
