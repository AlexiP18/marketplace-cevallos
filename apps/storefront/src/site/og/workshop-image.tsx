import {ImageResponse} from 'next/og';
import {getWorkshop} from '@/features/seller/workshops/data';
import {OG_IMAGE_SIZE, fetchSafeDataUri, getOgCopy, truncateOgText} from './copy';

export default async function WorkshopOpenGraphImage({
    params,
}: {
    params: Promise<{locale: string; slug: string}>;
}) {
    const {locale, slug} = await params;
    const copy = getOgCopy(locale);
    const workshop = await getWorkshop(slug, locale).catch(() => null);

    const businessName = truncateOgText(workshop?.businessName, 56) || copy.workshopFallbackName;
    const tagline = truncateOgText(workshop?.storefront?.tagline, 120) || copy.homeSubtitle;
    const locationLine = truncateOgText(workshop?.address, 64) || copy.workshopLocationFallback;
    const logoUri = await fetchSafeDataUri(workshop?.logo?.preview);

    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    backgroundColor: '#FAF8F5',
                    color: '#0F172A',
                    padding: '44px 52px',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottom: '1px solid #D7CEC1',
                        paddingBottom: '20px',
                    }}
                >
                    <div style={{display: 'flex', alignItems: 'center'}}>
                        <div
                            style={{
                                width: '14px',
                                height: '14px',
                                borderRadius: '4px',
                                backgroundColor: '#A04018',
                                marginRight: '12px',
                            }}
                        />
                        <span style={{fontSize: 26, fontWeight: 700}}>{copy.brand}</span>
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            backgroundColor: '#0F172A',
                            color: '#FAF8F5',
                            borderRadius: '999px',
                            padding: '8px 18px',
                            fontSize: 17,
                            fontWeight: 600,
                        }}
                    >
                        {copy.hub}
                    </div>
                </div>

                <div
                    style={{
                        display: 'flex',
                        flex: 1,
                        alignItems: 'center',
                        paddingTop: '24px',
                        paddingBottom: '24px',
                    }}
                >
                    {logoUri && (
                        <div
                            style={{
                                display: 'flex',
                                width: '240px',
                                height: '240px',
                                backgroundColor: '#FFFFFF',
                                border: '1px solid #D7CEC1',
                                borderRadius: '20px',
                                padding: '20px',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginRight: '40px',
                            }}
                        >
                            <img
                                src={logoUri}
                                alt=""
                                width={200}
                                height={200}
                                style={{
                                    width: '200px',
                                    height: '200px',
                                    objectFit: 'contain',
                                }}
                            />
                        </div>
                    )}

                    <div style={{display: 'flex', flexDirection: 'column', flex: 1}}>
                        <span
                            style={{
                                fontSize: 19,
                                fontWeight: 700,
                                color: '#A04018',
                                textTransform: 'uppercase',
                                letterSpacing: '0.1em',
                                marginBottom: '14px',
                            }}
                        >
                            {copy.workshopEyebrow}
                        </span>
                        <div
                            style={{
                                display: 'flex',
                                fontSize: 54,
                                fontWeight: 700,
                                lineHeight: 1.08,
                                letterSpacing: '-0.025em',
                                color: '#0F172A',
                                marginBottom: '16px',
                            }}
                        >
                            {businessName}
                        </div>
                        <div
                            style={{
                                display: 'flex',
                                fontSize: 24,
                                lineHeight: 1.4,
                                color: '#475569',
                                marginBottom: '20px',
                            }}
                        >
                            {tagline}
                        </div>
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                fontSize: 19,
                                fontWeight: 600,
                                color: '#0F172A',
                            }}
                        >
                            {locationLine}
                        </div>
                    </div>
                </div>

                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderTop: '1px solid #D7CEC1',
                        paddingTop: '20px',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #D7CEC1',
                            borderRadius: '10px',
                            padding: '10px 18px',
                            fontSize: 18,
                            fontWeight: 600,
                            color: '#0F172A',
                        }}
                    >
                        {copy.workshopAction}
                    </div>
                    <span style={{fontSize: 18, color: '#475569', fontWeight: 600}}>
                        {copy.footerOrigin}
                    </span>
                </div>
            </div>
        ),
        OG_IMAGE_SIZE,
    );
}
