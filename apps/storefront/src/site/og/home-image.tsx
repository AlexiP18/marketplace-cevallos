import {ImageResponse} from 'next/og';
import {OG_IMAGE_SIZE, getOgCopy} from './copy';

export default async function HomeOpenGraphImage({
    params,
}: {
    params: Promise<{locale: string}>;
}) {
    const {locale} = await params;
    const copy = getOgCopy(locale);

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
                    padding: '48px 56px',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottom: '1px solid #D7CEC1',
                        paddingBottom: '24px',
                    }}
                >
                    <div style={{display: 'flex', alignItems: 'center'}}>
                        <div
                            style={{
                                width: '16px',
                                height: '16px',
                                borderRadius: '4px',
                                backgroundColor: '#A04018',
                                marginRight: '14px',
                            }}
                        />
                        <span style={{fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em'}}>
                            {copy.brand}
                        </span>
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            backgroundColor: '#0F172A',
                            color: '#FAF8F5',
                            borderRadius: '999px',
                            padding: '10px 20px',
                            fontSize: 18,
                            fontWeight: 600,
                        }}
                    >
                        {copy.hub}
                    </div>
                </div>

                <div style={{display: 'flex', flexDirection: 'column', marginTop: '24px', marginBottom: '24px'}}>
                    <span
                        style={{
                            fontSize: 20,
                            fontWeight: 700,
                            color: '#A04018',
                            textTransform: 'uppercase',
                            letterSpacing: '0.1em',
                            marginBottom: '16px',
                        }}
                    >
                        {copy.homeEyebrow}
                    </span>
                    <div
                        style={{
                            display: 'flex',
                            fontSize: 62,
                            fontWeight: 700,
                            lineHeight: 1.08,
                            letterSpacing: '-0.03em',
                            color: '#0F172A',
                            maxWidth: '940px',
                            marginBottom: '20px',
                        }}
                    >
                        {copy.homeHeadline}
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            fontSize: 26,
                            lineHeight: 1.4,
                            color: '#475569',
                            maxWidth: '880px',
                        }}
                    >
                        {copy.homeSubtitle}
                    </div>
                </div>

                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderTop: '1px solid #D7CEC1',
                        paddingTop: '24px',
                    }}
                >
                    <div style={{display: 'flex', alignItems: 'center'}}>
                        {[copy.pillMakers, copy.pillWholesale, copy.pillPayments].map(item => (
                            <div
                                key={item}
                                style={{
                                    display: 'flex',
                                    backgroundColor: '#FFFFFF',
                                    border: '1px solid #D7CEC1',
                                    borderRadius: '10px',
                                    padding: '10px 18px',
                                    fontSize: 18,
                                    fontWeight: 600,
                                    color: '#0F172A',
                                    marginRight: '14px',
                                }}
                            >
                                {item}
                            </div>
                        ))}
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
