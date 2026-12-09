import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function seedDatabase() {
  await prisma.notification.deleteMany();
  await prisma.payout.deleteMany();
  await prisma.collaboration.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.agencyInvite.deleteMany();
  await prisma.rateCardItem.deleteMany();
  await prisma.portfolioItem.deleteMany();
  await prisma.socialAccount.deleteMany();
  await prisma.user.updateMany({ data: { agencyId: null } });
  await prisma.user.deleteMany();

  const [brandHash, agencyHash, creatorHash] = await Promise.all([
    bcrypt.hash('brand123', 10),
    bcrypt.hash('agency123', 10),
    bcrypt.hash('creator123', 10),
  ]);

  // 1. BRANDS
  const glowskin = await prisma.user.create({
    data: {
      email: 'brand@glowskin.id',
      passwordHash: brandHash,
      role: 'BRAND',
      name: 'GlowSkin Indonesia',
      username: 'glowskin.id',
      avatarInitials: 'GS',
      bio: 'Brand skincare lokal berbasis bahan aktif dermatologis untuk kulit sehat dan bercahaya di iklim tropis Indonesia.',
      city: 'Jakarta Selatan',
      category: 'Beauty & Skincare',
      websiteUrl: 'https://glowskin.id',
    },
  });

  const kopiNusantara = await prisma.user.create({
    data: {
      email: 'marketing@kopinusantara.co.id',
      passwordHash: brandHash,
      role: 'BRAND',
      name: 'Kopi Nusantara',
      username: 'kopinusantara',
      avatarInitials: 'KN',
      bio: 'Jaringan kedai kopi artisan asli biji pilihan Nusantara dari Gayo, Toraja, hingga Sumatera Selatan.',
      city: 'Palembang',
      category: 'Food & Beverage',
      websiteUrl: 'https://kopinusantara.co.id',
    },
  });

  // 2. AGENCY
  const stellar = await prisma.user.create({
    data: {
      email: 'admin@stellarmgmt.id',
      passwordHash: agencyHash,
      role: 'AGENCY',
      name: 'Stellar Creator Management',
      username: 'stellarmgmt',
      avatarInitials: 'SC',
      bio: 'Agensi manajemen talenta digital terkemuka yang menaungi kreator Beauty, Tech, Fitness, dan Fashion di seluruh Indonesia.',
      city: 'Jakarta Pusat',
      category: 'Multi-Niche Talent Management',
      websiteUrl: 'https://stellarmgmt.id',
      defaultCommissionPct: 20,
    },
  });

  // 3. INFLUENCERS — INDEPENDENT (role: INFLUENCER, agencyId: null)
  const nadia = await prisma.user.create({
    data: {
      email: 'nadia@creator.id',
      passwordHash: creatorHash,
      role: 'INFLUENCER',
      name: 'Nadia Putri',
      username: 'nadiaputri',
      avatarInitials: 'NP',
      bio: 'Beauty & Skincare Enthusiast · Review jujur, rutinitas harian glowing, dan tutorial makeup natural untuk Gen-Z & Milenial.',
      city: 'Bandung',
      category: 'Beauty & Lifestyle',
      websiteUrl: 'https://instagram.com/nadiaputri.glow',
      agencyId: null,
      defaultCommissionPct: 0,
      isAvailable: true,
      socialAccounts: {
        create: [
          { platform: 'Instagram', handle: '@nadiaputri.glow', followers: 85000, engagementRate: 5.8, avgViews: 42000 },
          { platform: 'TikTok', handle: '@nadiaglow', followers: 142000, engagementRate: 7.2, avgViews: 96000 },
        ],
      },
      portfolioItems: {
        create: [
          {
            title: 'Rutinitas Pagi Anti Kusam dengan Sunscreen SPF 50',
            brandName: 'Avoskin ID',
            platform: 'TikTok',
            postUrl: 'https://tiktok.com/@nadiaglow/video/7410293841',
            metricsSummary: '164K views · 14,2K likes · ER 8,6%',
          },
          {
            title: 'GRWM Kuliah & Hangout Pakai Lip Tint Lokal',
            brandName: 'Wardah Beauty',
            platform: 'Instagram',
            postUrl: 'https://instagram.com/reel/C8nadiaputri01',
            metricsSummary: '91K views · 6,4K likes · 312 komentar',
          },
          {
            title: '7 Hari Challenge Kulit Lembap Sebelum Tidur',
            brandName: 'Somethinc Official',
            platform: 'TikTok',
            postUrl: 'https://tiktok.com/@nadiaglow/video/7410992102',
            metricsSummary: '210K views · 19,8K likes · 1,1K shares',
          },
        ],
      },
      rateCardItems: {
        create: [
          {
            platform: 'TikTok',
            deliverable: '1x TikTok Video (60 detik) + Link Keranjang Kuning',
            price: 3500000,
            turnaroundDays: 3,
            maxRevisions: 2,
            notes: 'Termasuk konsep script, shooting HD, dan 2x revisi minor gratis.',
          },
          {
            platform: 'Instagram',
            deliverable: '1x Instagram Reels + 2x Story Link',
            price: 2000000,
            turnaroundDays: 3,
            maxRevisions: 2,
            notes: 'Mirroring ke IG Feed selama minimal 30 hari.',
          },
          {
            platform: 'Instagram',
            deliverable: 'Paket 3x Instagram Story (Tag + Swipe Link)',
            price: 750000,
            turnaroundDays: 2,
            maxRevisions: 1,
            notes: 'Cocok untuk pengumuman promo flash sale dan peluncuran produk.',
          },
        ],
      },
    },
    include: { rateCardItems: true },
  });

  const dimas = await prisma.user.create({
    data: {
      email: 'dimas@creator.id',
      passwordHash: creatorHash,
      role: 'INFLUENCER',
      name: 'Dimas Kuliner',
      username: 'dimaskuliner',
      avatarInitials: 'DK',
      bio: 'Food Vlogger & Penjelajah Kuliner Palembang · Mengulas hidden gem kafe, kopi lokal, hingga kuliner kaki lima dengan gaya santai.',
      city: 'Palembang',
      category: 'Food & Culinary',
      websiteUrl: 'https://tiktok.com/@dimaskuliner.plg',
      agencyId: null,
      defaultCommissionPct: 0,
      isAvailable: true,
      socialAccounts: {
        create: [
          { platform: 'Instagram', handle: '@dimaskuliner.plg', followers: 64000, engagementRate: 6.1, avgViews: 38000 },
          { platform: 'TikTok', handle: '@dimaskuliner', followers: 118000, engagementRate: 7.6, avgViews: 84000 },
        ],
      },
      portfolioItems: {
        create: [
          {
            title: 'Berburu Kopi Susu Terbaik di Palembang',
            brandName: 'Fore Coffee',
            platform: 'TikTok',
            postUrl: 'https://tiktok.com/@dimaskuliner/video/7402192211',
            metricsSummary: '132K views · 11,4K likes · 480 shares',
          },
          {
            title: 'Review Menu Baru Pempek & Es Kacang Merah',
            brandName: 'Pempek Beringin',
            platform: 'Instagram',
            postUrl: 'https://instagram.com/reel/C8dimasplg02',
            metricsSummary: '74K views · 5,2K likes · ER 6,9%',
          },
        ],
      },
      rateCardItems: {
        create: [
          {
            platform: 'Instagram',
            deliverable: '1x IG Reels Food Review + Visit Lokasi',
            price: 2200000,
            turnaroundDays: 4,
            maxRevisions: 2,
            notes: 'Area Palembang bebas biaya transportasi.',
          },
          {
            platform: 'TikTok',
            deliverable: '1x TikTok Video Review (45-60 detik)',
            price: 1800000,
            turnaroundDays: 3,
            maxRevisions: 2,
            notes: 'Termasuk voiceover cinematic dan tag lokasi.',
          },
        ],
      },
    },
    include: { rateCardItems: true },
  });

  // 4. INFLUENCERS — MANAGEMENT (role: INFLUENCER, agencyId: stellar.id)
  const rizky = await prisma.user.create({
    data: {
      email: 'rizky@talent.id',
      passwordHash: creatorHash,
      role: 'INFLUENCER',
      name: 'Rizky Pratama',
      username: 'rizkypratama',
      avatarInitials: 'RP',
      bio: 'Tech Reviewer & Gaming Creator · Pembahasan mendalam gadget, smart device, dan gaya hidup digital secara objektif.',
      city: 'Jakarta Barat',
      category: 'Tech & Gaming',
      websiteUrl: 'https://youtube.com/@rizkypratamatechs',
      agencyId: stellar.id,
      defaultCommissionPct: 20,
      isAvailable: true,
      socialAccounts: {
        create: [
          { platform: 'YouTube', handle: '@RizkyPratamaTech', followers: 210000, engagementRate: 6.4, avgViews: 135000 },
          { platform: 'TikTok', handle: '@rizkytech.id', followers: 175000, engagementRate: 8.2, avgViews: 120000 },
        ],
      },
      portfolioItems: {
        create: [
          {
            title: 'Unboxing & Review Smartphone Flagship 2026',
            brandName: 'Samsung Indonesia',
            platform: 'YouTube',
            postUrl: 'https://youtube.com/watch?v=rizkyflagship26',
            metricsSummary: '245K views · 18,9K likes · ER 7,9%',
          },
          {
            title: 'Setup Meja Gaming Minimalis Budget Mahasiswa',
            brandName: 'Logitech G ID',
            platform: 'TikTok',
            postUrl: 'https://tiktok.com/@rizkytech.id/video/7409981234',
            metricsSummary: '188K views · 16,1K likes · 920 shares',
          },
        ],
      },
      rateCardItems: {
        create: [
          {
            platform: 'YouTube',
            deliverable: '1x Dedicated YouTube Review (8-12 menit)',
            price: 5000000,
            turnaroundDays: 5,
            maxRevisions: 2,
            notes: 'Koordinasi kontrak dan brief melalui Stellar Creator Management.',
          },
          {
            platform: 'TikTok',
            deliverable: '1x TikTok Tech Showcase (60 detik)',
            price: 3000000,
            turnaroundDays: 3,
            maxRevisions: 2,
            notes: 'Produksi studio 4K + subtitle Indonesia.',
          },
        ],
      },
    },
    include: { rateCardItems: true },
  });

  const salsa = await prisma.user.create({
    data: {
      email: 'salsa@talent.id',
      passwordHash: creatorHash,
      role: 'INFLUENCER',
      name: 'Salsa Beauty',
      username: 'salsabeauty',
      avatarInitials: 'SB',
      bio: 'Certified MUA & Skincare Content Creator di bawah naungan Stellar Creator Management.',
      city: 'Surabaya',
      category: 'Beauty & Skincare',
      agencyId: stellar.id,
      defaultCommissionPct: 20,
      isAvailable: true,
      socialAccounts: {
        create: [
          { platform: 'TikTok', handle: '@salsabeauty.id', followers: 195000, engagementRate: 7.4, avgViews: 112000 },
          { platform: 'Instagram', handle: '@salsa.mua', followers: 98000, engagementRate: 5.5, avgViews: 47000 },
        ],
      },
      portfolioItems: {
        create: [
          {
            title: 'Battle Sunscreen Tanpa Whitecast untuk Kulit Sawo Matang',
            brandName: 'Azarine Cosmetic',
            platform: 'TikTok',
            postUrl: 'https://tiktok.com/@salsabeauty.id/video/740511234',
            metricsSummary: '176K views · 15,3K likes · ER 8,8%',
          },
        ],
      },
      rateCardItems: {
        create: [
          {
            platform: 'TikTok',
            deliverable: '1x TikTok Tutorial / Review Skincare',
            price: 3000000,
            turnaroundDays: 3,
            maxRevisions: 2,
            notes: 'Include usage rights organik 30 hari.',
          },
          {
            platform: 'Instagram',
            deliverable: '1x IG Reels + 3x IG Story',
            price: 2400000,
            turnaroundDays: 3,
            maxRevisions: 2,
            notes: 'Dikelola penuh oleh Stellar Creator Management.',
          },
        ],
      },
    },
  });

  const bima = await prisma.user.create({
    data: {
      email: 'bima@talent.id',
      passwordHash: creatorHash,
      role: 'INFLUENCER',
      name: 'Bima Fitness',
      username: 'bimafitness',
      avatarInitials: 'BF',
      bio: 'Personal Trainer & Healthy Lifestyle Creator · Edukasi olahraga harian, nutrisi sehat, dan minuman rendah gula.',
      city: 'Jakarta Selatan',
      category: 'Health & Fitness',
      agencyId: stellar.id,
      defaultCommissionPct: 18,
      isAvailable: true,
      socialAccounts: {
        create: [
          { platform: 'Instagram', handle: '@bimafit.id', followers: 112000, engagementRate: 6.0, avgViews: 58000 },
          { platform: 'TikTok', handle: '@bimafitness', followers: 134000, engagementRate: 6.9, avgViews: 79000 },
        ],
      },
      portfolioItems: {
        create: [
          {
            title: 'Pre-Workout Kopi Hitam vs Minuman Energi',
            brandName: 'L-Men Indonesia',
            platform: 'TikTok',
            postUrl: 'https://tiktok.com/@bimafitness/video/740883321',
            metricsSummary: '108K views · 8,9K likes · ER 7,1%',
          },
        ],
      },
      rateCardItems: {
        create: [
          {
            platform: 'TikTok',
            deliverable: '1x TikTok Fitness Lifestyle Video',
            price: 2200000,
            turnaroundDays: 3,
            maxRevisions: 2,
            notes: 'Pengambilan gambar di studio gym profesional.',
          },
        ],
      },
    },
  });

  const citra = await prisma.user.create({
    data: {
      email: 'citra@talent.id',
      passwordHash: creatorHash,
      role: 'INFLUENCER',
      name: 'Citra Fashion',
      username: 'citrafashion',
      avatarInitials: 'CF',
      bio: 'Modest Fashion Stylist & OOTD Lookbook Creator · Mix & match kasual hingga formal untuk wanita aktif.',
      city: 'Yogyakarta',
      category: 'Fashion & Lifestyle',
      agencyId: stellar.id,
      defaultCommissionPct: 20,
      isAvailable: true,
      socialAccounts: {
        create: [
          { platform: 'Instagram', handle: '@citra.ootd', followers: 128000, engagementRate: 6.5, avgViews: 65000 },
          { platform: 'TikTok', handle: '@citrafashion', followers: 156000, engagementRate: 7.1, avgViews: 92000 },
        ],
      },
      portfolioItems: {
        create: [
          {
            title: '5 Inspirasi Outfit Ngopi Sore Estetik',
            brandName: 'Berrybenka',
            platform: 'Instagram',
            postUrl: 'https://instagram.com/reel/C8citraootd05',
            metricsSummary: '115K views · 9,2K likes · ER 7,4%',
          },
        ],
      },
      rateCardItems: {
        create: [
          {
            platform: 'Instagram',
            deliverable: '1x IG Reels Lookbook + Carousel 5 Foto',
            price: 2600000,
            turnaroundDays: 4,
            maxRevisions: 2,
            notes: 'Bisa bundling dengan TikTok Video.',
          },
        ],
      },
    },
  });

  // 5. AGENCY INVITE (Pending invite to Independent creator Dimas)
  await prisma.agencyInvite.create({
    data: {
      agencyId: stellar.id,
      influencerId: dimas.id,
      commissionPct: 18,
      status: 'PENDING',
    },
  });

  // 6. CAMPAIGNS (4 Public [FIXED & RANGED] + 1 Private with inviteToken)
  const campSunscreen = await prisma.campaign.create({
    data: {
      brandId: glowskin.id,
      title: 'Promosi Sunscreen Baru SPF 50+ Aqua Glow',
      brief:
        'Perkenalkan GlowSkin Aqua Glow Sunscreen SPF 50+ PA++++ yang ringan, cepat meresap, dan tanpa whitecast. Tunjukkan tes aplikasi langsung di wajah sebelum aktivitas luar ruang serta sebutkan promo diskon 20% dengan kode GLOWSUN20.',
      visibility: 'PUBLIC',
      category: 'Beauty & Skincare',
      platform: 'TikTok',
      deliverables: '1x TikTok Video (45–60 detik) + Link Produk di Bio/Keranjang Kuning',
      minFollowers: 50000,
      minEr: 4.5,
      targetViews: 100000,
      pricingType: 'RANGED',
      rewardAmount: 3000000,
      rewardMin: 1500000,
      rewardMax: 3000000,
      allowNegotiateUp: true,
      inviteToken: 'pub-sunscreen-2026',
      inviteLinkActive: true,
      deadline: new Date('2026-12-28T16:59:00Z'),
      status: 'OPEN',
    },
  });

  const campKopiPalembang = await prisma.campaign.create({
    data: {
      brandId: kopiNusantara.id,
      title: 'Food Review Kopi Nusantara Palembang',
      brief:
        'Ajak audiens menikmati suasana gerai terbaru Kopi Nusantara di Palembang bersama menu unggulan Kopi Susu Gula Aren dan Croissant Pandan. Tampilkan visual pouring kopi yang menggugah selera dan ulasan rasa yang autentik.',
      visibility: 'PUBLIC',
      category: 'Food & Beverage',
      platform: 'Instagram',
      deliverables: '1x Instagram Reels (30–45 detik) + 2x Instagram Story Tag Lokasi',
      minFollowers: 40000,
      minEr: 4.0,
      targetViews: 80000,
      pricingType: 'FIXED',
      rewardAmount: 2500000,
      rewardMin: 2500000,
      rewardMax: 2500000,
      allowNegotiateUp: false,
      inviteToken: 'pub-kopi-palembang-2026',
      inviteLinkActive: true,
      deadline: new Date('2026-12-24T16:59:00Z'),
      status: 'OPEN',
    },
  });

  const campSerum = await prisma.campaign.create({
    data: {
      brandId: glowskin.id,
      title: 'Kampanye Serum Glowing 7 Hari',
      brief:
        'Dokumentasikan perubahan tekstur dan kecerahan kulit setelah pemakaian GlowSkin Niacinamide 10% + Tranexamic Serum selama 7 hari. Gunakan pencahayaan natural tanpa filter wajah berlebih agar ulasan terasa jujur.',
      visibility: 'PUBLIC',
      category: 'Beauty & Skincare',
      platform: 'Instagram',
      deliverables: '1x Instagram Reels Before-After + 1x IG Story Link',
      minFollowers: 30000,
      minEr: 4.0,
      targetViews: 65000,
      pricingType: 'RANGED',
      rewardAmount: 2000000,
      rewardMin: 1500000,
      rewardMax: 2500000,
      allowNegotiateUp: false,
      inviteToken: 'pub-serum-2026',
      inviteLinkActive: true,
      deadline: new Date('2026-12-30T16:59:00Z'),
      status: 'OPEN',
    },
  });

  const campKopiAren = await prisma.campaign.create({
    data: {
      brandId: kopiNusantara.id,
      title: 'Review Kopi Susu Gula Aren Edisi Spesial Akhir Tahun',
      brief:
        'Konten storytelling santai mengenai rutinitas produktif atau momen olahraga/kerja ditemani Kopi Susu Gula Aren Less Sugar dari Kopi Nusantara. Soroti keseimbangan rasa kopi robusta-arabika dan gula aren organik.',
      visibility: 'PUBLIC',
      category: 'Food & Beverage',
      platform: 'TikTok',
      deliverables: '1x TikTok Video (30–60 detik) + Hashtag #KopiNusantara2026',
      minFollowers: 50000,
      minEr: 4.5,
      targetViews: 70000,
      pricingType: 'FIXED',
      rewardAmount: 1800000,
      rewardMin: 1800000,
      rewardMax: 1800000,
      allowNegotiateUp: false,
      inviteToken: 'pub-kopi-aren-2026',
      inviteLinkActive: true,
      deadline: new Date('2026-12-27T16:59:00Z'),
      status: 'OPEN',
    },
  });

  const campVipPrivate = await prisma.campaign.create({
    data: {
      brandId: glowskin.id,
      title: 'VIP Exclusive Launch · Smart Skin Analyzer & Skincare Kit',
      brief:
        'Campaign khusus undangan (Invite-Only) untuk peluncuran perangkat Smart Skin Analyzer kolaborasi GlowSkin Lab. Kreator terpilih akan menerima unit eksklusif lebih awal dan membuat ulasan komprehensif.',
      visibility: 'PRIVATE',
      category: 'Tech & Gaming',
      platform: 'YouTube',
      deliverables: '1x Dedicated YouTube Video (6–10 menit) + 1x Short Cut',
      minFollowers: 100000,
      minEr: 5.0,
      targetViews: 150000,
      pricingType: 'FIXED',
      rewardAmount: 5000000,
      rewardMin: 5000000,
      rewardMax: 5000000,
      allowNegotiateUp: false,
      inviteToken: 'vip-glowskin-2026',
      inviteLinkActive: true,
      deadline: new Date('2026-12-22T16:59:00Z'),
      status: 'OPEN',
    },
  });

  // 7. COLLABORATIONS (Covering EVERY new workflow state!)
  // A: PENDING (BRAND_INVITE) -> Nadia Putri invited to Promosi Sunscreen Baru
  const colPendingInvite = await prisma.collaboration.create({
    data: {
      campaignId: campSunscreen.id,
      influencerId: nadia.id,
      agencyId: null,
      initiatedBy: 'BRAND_INVITE',
      rateCardId: nadia.rateCardItems[0]?.id || null,
      agreedReward: 3000000,
      proposedReward: 3000000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 0,
      status: 'PENDING',
      contentStatus: 'EMPTY',
    },
  });

  // B: PENDING (INFLUENCER_APPLY with Rate Card higher negotiation!) -> Dimas on Kopi Susu Gula Aren
  const colPendingApply = await prisma.collaboration.create({
    data: {
      campaignId: campKopiAren.id,
      influencerId: dimas.id,
      agencyId: null,
      initiatedBy: 'INFLUENCER_APPLY',
      rateCardId: dimas.rateCardItems[0]?.id || null,
      agreedReward: 2200000,
      proposedReward: 2200000,
      pricingDiffStatus: 'HIGHER',
      negotiationNote: 'Termasuk kunjungan langsung ke 2 gerai Kopi Nusantara Palembang & mirroring Reels.',
      agencyCommissionPct: 0,
      status: 'PENDING',
      contentStatus: 'EMPTY',
    },
  });

  // C: PENDING (AGENCY_RECOMMEND) -> Stellar recommended Citra Fashion to Kampanye Serum Glowing
  const colPendingAgency = await prisma.collaboration.create({
    data: {
      campaignId: campSerum.id,
      influencerId: citra.id,
      agencyId: stellar.id,
      initiatedBy: 'AGENCY_RECOMMEND',
      agreedReward: 2000000,
      proposedReward: 2000000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 20,
      status: 'PENDING',
      contentStatus: 'EMPTY',
    },
  });

  // D: ACTIVE (Konten Kosong) -> Salsa Beauty on Promosi Sunscreen Baru
  const colActiveEmpty = await prisma.collaboration.create({
    data: {
      campaignId: campSunscreen.id,
      influencerId: salsa.id,
      agencyId: stellar.id,
      initiatedBy: 'AGENCY_RECOMMEND',
      agreedReward: 3000000,
      proposedReward: 3000000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 20,
      status: 'ACTIVE',
      contentStatus: 'EMPTY',
    },
  });

  // E: CONTENT_SUBMITTED -> Nadia Putri on Kampanye Serum Glowing 7 Hari (waiting Brand content review)
  const colContentSubmitted = await prisma.collaboration.create({
    data: {
      campaignId: campSerum.id,
      influencerId: nadia.id,
      agencyId: null,
      initiatedBy: 'INFLUENCER_APPLY',
      agreedReward: 2000000,
      proposedReward: 2000000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 0,
      status: 'CONTENT_SUBMITTED',
      contentStatus: 'SUBMITTED',
      contentUrl: 'https://instagram.com/reel/C8nadiaglow-serum7hari',
      contentCaption:
        'Hari ke-7 pakai GlowSkin Niacinamide Serum! Tekstur kulit jauh lebih halus dan bekas jerawat memudar. Pakai kode NADIAGLOW buat diskon 15% ya! #GlowSkinID #Serum7Hari',
    },
  });

  // F: REVISION_REQUESTED -> Bima Fitness on Kopi Susu Gula Aren (distinct brandRevisionNote vs contentCaption!)
  const colRevisionRequested = await prisma.collaboration.create({
    data: {
      campaignId: campKopiAren.id,
      influencerId: bima.id,
      agencyId: stellar.id,
      initiatedBy: 'BRAND_INVITE',
      agreedReward: 1800000,
      proposedReward: 1800000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 18,
      status: 'REVISION_REQUESTED',
      contentStatus: 'REVISION_REQUESTED',
      contentUrl: 'https://tiktok.com/@bimafitness/video/draft-kopiaren-v1',
      contentCaption: 'Kopi susu favorit sebelum latihan pagi biar makin fokus! #KopiNusantara2026',
      revisionNote:
        'Videonya sudah sangat energik! Mohon tambahkan close-up kemasan Kopi Susu Gula Aren Less Sugar di 3 detik pembuka dan sebutkan kalimat "gula aren organik" pada voiceover.',
      brandRevisionNote:
        'Videonya sudah sangat energik! Mohon tambahkan close-up kemasan Kopi Susu Gula Aren Less Sugar di 3 detik pembuka dan sebutkan kalimat "gula aren organik" pada voiceover.',
    },
  });

  // G: AWAITING_TARGET_PROOF -> Citra Fashion on Promosi Sunscreen Baru (content approved, chasing KPI target!)
  const colAwaitingTarget = await prisma.collaboration.create({
    data: {
      campaignId: campSunscreen.id,
      influencerId: citra.id,
      agencyId: stellar.id,
      initiatedBy: 'AGENCY_RECOMMEND',
      agreedReward: 2600000,
      proposedReward: 2600000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 20,
      status: 'AWAITING_TARGET_PROOF',
      contentStatus: 'APPROVED',
      contentUrl: 'https://tiktok.com/@citrafashion/video/glowskin-aqua-sunscreen',
      contentCaption: 'OOTD siang bolong tetap nyaman karena pakai GlowSkin Aqua Glow SPF 50+ tanpa whitecast! Pakai kode GLOWSUN20 ya.',
    },
  });

  // H: TARGET_PROOF_SUBMITTED -> Bima Fitness on Promosi Sunscreen Baru (KPI proof uploaded, waiting Brand confirmation!)
  const colTargetProofSubmitted = await prisma.collaboration.create({
    data: {
      campaignId: campSunscreen.id,
      influencerId: bima.id,
      agencyId: stellar.id,
      initiatedBy: 'AGENCY_RECOMMEND',
      agreedReward: 2200000,
      proposedReward: 2200000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 18,
      status: 'TARGET_PROOF_SUBMITTED',
      contentStatus: 'APPROVED',
      contentUrl: 'https://tiktok.com/@bimafitness/video/sunscreen-lari-pagi',
      contentCaption: 'Lari pagi 10K di bawah terik matahari tetap aman pakai GlowSkin Aqua Glow SPF 50+! #GlowSkinID',
      targetProofUrl: 'https://drive.google.com/file/d/insight-bima-sunscreen-118k/view',
      targetProofNote: 'Target 100K views terlampaui di hari ke-4 penayangan (118.400 views organik, ER 7.8%).',
      views: 118400,
      likes: 8620,
      comments: 342,
      shares: 274,
      achievedViews: 118400,
      achievedLikes: 8620,
      achievedComments: 342,
      achievedEr: 7.8,
    },
  });

  // I: COMPLETED (Ready to claim for BOTH Rizky & Stellar Agency)
  const colCompletedUnclaimedManaged = await prisma.collaboration.create({
    data: {
      campaignId: campVipPrivate.id,
      influencerId: rizky.id,
      agencyId: stellar.id,
      initiatedBy: 'BRAND_INVITE',
      rateCardId: rizky.rateCardItems[0]?.id || null,
      agreedReward: 5000000,
      proposedReward: 5000000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 20,
      status: 'COMPLETED',
      contentStatus: 'APPROVED',
      contentUrl: 'https://youtube.com/watch?v=rizky-glowskin-analyzer-vip',
      contentCaption:
        'Pertama di Indonesia! Review lengkap Smart Skin Analyzer dari GlowSkin Lab — seberapa akurat analisis kelembapan kulitnya?',
      targetProofUrl: 'https://studio.youtube.com/analytics/rizky-glowskin-vip',
      targetProofNote: 'Melampaui target 150K views dalam 5 hari.',
      views: 178400,
      likes: 14820,
      comments: 642,
      shares: 1180,
      achievedViews: 178400,
      achievedLikes: 14820,
      achievedComments: 642,
      achievedEr: 9.33,
    },
  });

  // J: COMPLETED (Ready to claim for Independent Nadia Putri)
  const colCompletedUnclaimedIndep = await prisma.collaboration.create({
    data: {
      campaignId: campKopiPalembang.id,
      influencerId: nadia.id,
      agencyId: null,
      initiatedBy: 'INFLUENCER_APPLY',
      agreedReward: 2500000,
      proposedReward: 2500000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 0,
      status: 'COMPLETED',
      contentStatus: 'APPROVED',
      contentUrl: 'https://instagram.com/reel/C8nadiaputri-kopinusantara',
      contentCaption:
        'Ngopi estetik sambil nugas di Kopi Nusantara! Favoritku Kopi Susu Gula Aren + Croissant Pandan yang renyah banget.',
      targetProofUrl: 'https://instagram.com/insights/nadiaputri-kopinusantara',
      views: 102400,
      likes: 7850,
      comments: 318,
      shares: 540,
      achievedViews: 102400,
      achievedLikes: 7850,
      achievedComments: 318,
      achievedEr: 8.5,
    },
  });

  // K: COMPLETED + ALREADY CLAIMED PAYOUT (Dimas Kuliner)
  const colCompletedPaid = await prisma.collaboration.create({
    data: {
      campaignId: campKopiPalembang.id,
      influencerId: dimas.id,
      agencyId: null,
      initiatedBy: 'BRAND_INVITE',
      agreedReward: 2500000,
      proposedReward: 2500000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 0,
      status: 'COMPLETED',
      contentStatus: 'APPROVED',
      contentUrl: 'https://instagram.com/reel/C8dimaskuliner-kopipalembang',
      contentCaption:
        'Wajib mampir! Gerai baru Kopi Nusantara Palembang punya racikan kopi aren yang creamy dan nggak terlalu manis.',
      views: 94600,
      likes: 6920,
      comments: 285,
      shares: 490,
      achievedViews: 94600,
      achievedLikes: 6920,
      achievedComments: 285,
      achievedEr: 8.13,
    },
  });

  // L: COMPLETED + ALREADY CLAIMED PAYOUT (Salsa Beauty + Stellar)
  const colCompletedPaidAgency = await prisma.collaboration.create({
    data: {
      campaignId: campSerum.id,
      influencerId: salsa.id,
      agencyId: stellar.id,
      initiatedBy: 'AGENCY_RECOMMEND',
      agreedReward: 2000000,
      proposedReward: 2000000,
      pricingDiffStatus: 'MATCH',
      agencyCommissionPct: 20,
      status: 'COMPLETED',
      contentStatus: 'APPROVED',
      contentUrl: 'https://instagram.com/reel/C8salsabeauty-glowserum',
      contentCaption:
        'Hasil pemakaian rutin 7 hari GlowSkin Niacinamide Serum — kulit lebih plump dan cerah merata!',
      views: 88200,
      likes: 6410,
      comments: 294,
      shares: 412,
      achievedViews: 88200,
      achievedLikes: 6410,
      achievedComments: 294,
      achievedEr: 8.07,
    },
  });

  // 8. SEED PAYOUTS
  const payoutDimas = await prisma.payout.create({
    data: {
      collaborationId: colCompletedPaid.id,
      recipientId: dimas.id,
      recipientType: 'INFLUENCER',
      grossAmount: 2500000,
      platformFeePct: 5.0,
      platformFeeAmount: 125000,
      agencyCommissionPct: 0,
      agencyCommissionAmount: 0,
      netAmount: 2375000,
      paymentMethod: 'Bank Transfer',
      providerName: 'BCA',
      accountNumber: '8420193847',
      accountHolder: 'Dimas Aditya Saputra',
      transactionCode: 'CH-PAY-20261203-4821',
      status: 'PROCESSED',
    },
  });

  await prisma.payout.create({
    data: {
      collaborationId: colCompletedPaidAgency.id,
      recipientId: salsa.id,
      recipientType: 'INFLUENCER',
      grossAmount: 2000000,
      platformFeePct: 5.0,
      platformFeeAmount: 100000,
      agencyCommissionPct: 20,
      agencyCommissionAmount: 400000,
      netAmount: 1500000,
      paymentMethod: 'E-Wallet',
      providerName: 'GoPay',
      accountNumber: '081298765432',
      accountHolder: 'Salsa Ramadhani',
      transactionCode: 'CH-PAY-20261205-7192',
      status: 'PROCESSED',
    },
  });

  await prisma.payout.create({
    data: {
      collaborationId: colCompletedPaidAgency.id,
      recipientId: stellar.id,
      recipientType: 'AGENCY',
      grossAmount: 2000000,
      platformFeePct: 0,
      platformFeeAmount: 0,
      agencyCommissionPct: 20,
      agencyCommissionAmount: 400000,
      netAmount: 400000,
      paymentMethod: 'Bank Transfer',
      providerName: 'Mandiri',
      accountNumber: '1230098765432',
      accountHolder: 'PT Stellar Creator Management',
      transactionCode: 'CH-PAY-20261205-7199',
      status: 'PROCESSED',
    },
  });

  // 9. NOTIFICATIONS
  await prisma.notification.createMany({
    data: [
      {
        userId: glowskin.id,
        title: 'Bukti Target KPI Siap Dikonfirmasi',
        message: 'Bima Fitness telah mengunggah bukti pencapaian 118.400 views untuk "Promosi Sunscreen Baru SPF 50+ Aqua Glow".',
        type: 'TARGET_PROOF',
        isRead: false,
        targetRoute: `/brand/campaigns/${campSunscreen.id}/content`,
      },
      {
        userId: glowskin.id,
        title: 'Konten Baru Siap Direview',
        message: 'Nadia Putri telah mengirimkan draft konten untuk "Kampanye Serum Glowing 7 Hari".',
        type: 'CONTENT_SUBMITTED',
        isRead: false,
        targetRoute: `/monitor/${colContentSubmitted.id}?tab=konten`,
      },
      {
        userId: glowskin.id,
        title: 'Rekomendasi Talent dari Agency',
        message: 'Stellar Creator Management merekomendasikan Citra Fashion untuk "Kampanye Serum Glowing 7 Hari".',
        type: 'APPLICATION',
        isRead: false,
        targetRoute: '/brand/monitor?tab=pending',
      },
      {
        userId: kopiNusantara.id,
        title: 'Pengajuan Kreator dengan Penawaran Harga',
        message: 'Dimas Kuliner mengajukan diri pada "Review Kopi Susu Gula Aren" dengan penawaran Rp2.200.000.',
        type: 'APPLICATION',
        isRead: false,
        targetRoute: '/brand/monitor?tab=pending',
      },
      {
        userId: nadia.id,
        title: 'Undangan Campaign Baru dari GlowSkin Indonesia',
        message: 'Anda diundang untuk bergabung di campaign "Promosi Sunscreen Baru SPF 50+ Aqua Glow" (Reward Rp3.000.000).',
        type: 'INVITE',
        isRead: false,
        targetRoute: '/influencer/monitor?tab=undangan',
      },
      {
        userId: nadia.id,
        title: 'Reward Siap Diklaim!',
        message: 'Campaign "Food Review Kopi Nusantara Palembang" telah dikonfirmasi Brand. Klaim reward Anda sekarang!',
        type: 'REWARD_READY',
        isRead: false,
        targetRoute: `/payout/claim/${colCompletedUnclaimedIndep.id}`,
      },
      {
        userId: dimas.id,
        title: 'Undangan Kemitraan Management',
        message: 'Stellar Creator Management mengundang Anda bergabung dengan skema komisi 18%.',
        type: 'AGENCY_INVITE',
        isRead: false,
        targetRoute: '/influencer/partnership',
      },
      {
        userId: dimas.id,
        title: 'Pencairan Reward Diproses',
        message: `Bukti transaksi ${payoutDimas.transactionCode} sebesar Rp2.375.000 telah diterbitkan.`,
        type: 'PAYOUT',
        isRead: true,
        targetRoute: `/payout/receipt/${payoutDimas.id}`,
      },
      {
        userId: rizky.id,
        title: 'Campaign VIP Selesai · Reward Siap Diklaim!',
        message: 'GlowSkin Indonesia mengonfirmasi pencapaian video Anda di "VIP Exclusive Launch". Segera klaim reward Anda.',
        type: 'REWARD_READY',
        isRead: false,
        targetRoute: `/payout/claim/${colCompletedUnclaimedManaged.id}`,
      },
      {
        userId: bima.id,
        title: 'Permintaan Revisi Konten',
        message: 'Kopi Nusantara memberikan catatan revisi pada "Review Kopi Susu Gula Aren".',
        type: 'REVISION',
        isRead: false,
        targetRoute: `/monitor/${colRevisionRequested.id}?tab=konten`,
      },
      {
        userId: citra.id,
        title: 'Konten Disetujui · Lanjut Kejar Target KPI',
        message: 'GlowSkin Indonesia menyetujui konten Anda! Kirim bukti pencapaian 100K views di tab Pencapaian setelah target tercapai.',
        type: 'AWAITING_TARGET',
        isRead: false,
        targetRoute: `/monitor/${colAwaitingTarget.id}?tab=pencapaian`,
      },
      {
        userId: stellar.id,
        title: 'Komisi Agency Siap Diklaim',
        message: 'Rizky Pratama menyelesaikan "VIP Exclusive Launch". Komisi 20% (Rp1.000.000) siap dicairkan!',
        type: 'REWARD_READY',
        isRead: false,
        targetRoute: '/agency/commission',
      },
    ],
  });

  console.log('✅ Seed data CollabHub berhasil dimuat (2 Brand, 1 Agency, 6 Influencer, 5 Campaign, 12 Kolaborasi, 3 Payout).');
  return {
    glowskin,
    kopiNusantara,
    stellar,
    nadia,
    dimas,
    rizky,
    salsa,
    bima,
    citra,
    campSunscreen,
    campVipPrivate,
    colPendingInvite,
    colPendingApply,
    colPendingAgency,
    colActiveEmpty,
    colContentSubmitted,
    colRevisionRequested,
    colAwaitingTarget,
    colTargetProofSubmitted,
    colCompletedUnclaimedManaged,
    colCompletedUnclaimedIndep,
  };
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase()
    .then(() => prisma.$disconnect())
    .catch((err) => {
      console.error('Seed error:', err);
      prisma.$disconnect();
      process.exit(1);
    });
}
