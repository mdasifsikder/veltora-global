import { ImageResponse } from 'next/og';

export const size = { width: 512, height: 512 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 112,
          background: 'linear-gradient(135deg, #f5fbff 0%, #e5efff 100%)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: 332,
            height: 332,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #25b9ff 0%, #2457e6 55%, #10285f 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontSize: 252,
            fontWeight: 900,
            fontFamily: 'Arial',
            lineHeight: 1,
          }}
        >
          V
        </div>
        <div
          style={{
            position: 'absolute',
            width: 420,
            height: 170,
            borderTop: '22px solid #f07819',
            borderRadius: '50%',
            transform: 'rotate(-28deg)',
            top: 192,
            left: 44,
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 72,
            right: 72,
            width: 64,
            height: 64,
            borderRadius: 32,
            background: '#f07819',
            border: '10px solid #15366f',
          }}
        />
      </div>
    ),
    { ...size }
  );
}
