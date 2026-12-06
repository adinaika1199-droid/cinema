export const communityPresets = [
    'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=900&q=80',
]

export const samplePosts = [
    {
        id: 'sample-1', author: 'Мурат М.', avatar: 'ММ', date: '2026-11-27T08:30:00.000Z',
        species: 'Морхорт (Монстера)', category: 'Суроо/Кеңеш',
        caption: 'Жалбырагынын учтары саргайып жатат. Жарыктан жана сугаруудан башка эмне кылсам болот?',
        image: communityPresets[0], liked: false, likes: 42,
        comments: [{ id: 's1-c1', author: 'Эрмек', text: 'Жердин үстү кургаганда сугарып, түбүнөн суу чогулбагандай кылып коюңуз.' }],
    },
    {
        id: 'sample-2', author: 'Данияр К.', avatar: 'ДК', date: '2026-11-25T17:10:00.000Z',
        species: 'Бакча помидору', category: 'Ийгилик/Түшүм',
        caption: 'Бул жылы помидор түшүмү абдан жакшы болду! Биринчи жыйган себетти көрсөтөм.',
        image: communityPresets[1], liked: false, likes: 68,
        comments: [{ id: 's2-c1', author: 'Мээрим', text: 'Керемет түшүм! Жер семирткичти канча жыштыкта бересиз?' }],
    },
    {
        id: 'sample-3', author: 'Нурзат А.', avatar: 'НА', date: '2026-11-22T12:40:00.000Z',
        species: 'Чатыр гүлү', category: 'Бөлмө гүлдөрү',
        caption: 'Алгачкы гүлдөөнү көрүп жатам. Айдын канча саат жарыгы керек болот?',
        image: communityPresets[2], liked: false, likes: 31,
        comments: [],
    },
]
