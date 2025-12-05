CREATE TABLE IF NOT EXISTS ads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    content TEXT,
    image_url TEXT,
    link_url TEXT,
    placement VARCHAR(50) NOT NULL, -- 'chat_top', 'sidebar_bottom'
    ad_type VARCHAR(50) NOT NULL DEFAULT 'text', -- 'text', 'banner'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ads_placement ON ads(placement);
CREATE INDEX IF NOT EXISTS idx_ads_is_active ON ads(is_active);
