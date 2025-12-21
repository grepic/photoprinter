#!/bin/bash

# Script to generate PNG assets from SVG
# Requires ImageMagick or similar tool

echo "📱 Generating mobile app assets..."

# Check if convert (ImageMagick) is available
if ! command -v convert &> /dev/null; then
    echo "⚠️  ImageMagick not found. Installing..."
    # For production, you would install it
    echo "Please install ImageMagick: sudo apt-get install imagemagick"
    echo ""
    echo "For now, using placeholder PNGs..."

    # Create placeholder PNGs with solid colors for development
    mkdir -p apps/mobile/assets

    # Create simple placeholder icon (512x512 for development)
    cat > apps/mobile/assets/icon.png.txt << 'EOF'
This is a placeholder. Generate actual PNG with:
convert apps/mobile/assets/icon.svg -resize 1024x1024 apps/mobile/assets/icon.png
EOF

    cat > apps/mobile/assets/splash.png.txt << 'EOF'
This is a placeholder. Generate actual PNG with:
convert apps/mobile/assets/splash.svg -resize 1284x2778 apps/mobile/assets/splash.png
EOF

    cat > apps/mobile/assets/adaptive-icon.png.txt << 'EOF'
This is a placeholder. Generate actual PNG with:
convert apps/mobile/assets/icon.svg -resize 1024x1024 apps/mobile/assets/adaptive-icon.png
EOF

    cat > apps/mobile/assets/favicon.png.txt << 'EOF'
This is a placeholder. Generate actual PNG with:
convert apps/mobile/assets/icon.svg -resize 48x48 apps/mobile/assets/favicon.png
EOF

    echo "✅ Placeholder files created"
    echo "ℹ️  SVG files are in apps/mobile/assets/"
    echo "ℹ️  Use ImageMagick to convert to PNG for production"
    exit 0
fi

# Generate PNGs from SVG
cd apps/mobile/assets

echo "Generating icon.png (1024x1024)..."
convert icon.svg -resize 1024x1024 icon.png

echo "Generating splash.png (1284x2778)..."
convert splash.svg -resize 1284x2778 splash.png

echo "Generating adaptive-icon.png (1024x1024)..."
convert icon.svg -resize 1024x1024 adaptive-icon.png

echo "Generating favicon.png (48x48)..."
convert icon.svg -resize 48x48 favicon.png

echo "✅ All assets generated successfully!"
