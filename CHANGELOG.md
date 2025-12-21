# Changelog

All notable changes to SnapPrint Pro will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-01-01

### Added
- Initial release
- React Native mobile app with Expo
- Photo editor with filters and presets
- Multiple product types: prints, posters, canvas, calendars
- Stripe payment integration
- Printify print-on-demand fulfillment
- Real-time order tracking
- User authentication with JWT
- Image storage with S3/MinIO
- Background job processing with BullMQ
- Calendar generation pipeline
- Docker Compose infrastructure
- Complete API documentation

### Security
- JWT-based authentication
- Secure password hashing with bcrypt
- Stripe webhook signature verification
- Input validation with Zod
- Rate limiting on API endpoints
