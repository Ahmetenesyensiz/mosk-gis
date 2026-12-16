# MOSK GIS: Harita Tabanlı Geometri Yönetimi

Harita üzerinde nokta, çizgi ve alan çizip PostGIS'e kaydeden, bunların bilgilerini ve şekillerini düzenlemeyi sağlayan, çizilen bir alanın içindeki tüm geometrileri mekansal sorguyla bulan web uygulaması.

<!-- Ekran görüntüsü veya kısa GIF buraya (docs/screenshot.png): alan çizip mekansal sorguyu çalıştırma. -->

## Mimari

```
Tarayıcı: Leaflet + Leaflet-Geoman
   │   REST üzerinden GeoJSON
   ▼
ASP.NET Core Web API (.NET 9)
   │   GeoFeaturesController → GeoFeatureService
   │   GeoJSON ⇄ NetTopologySuite geometrisi (SRID 4326)
   ▼
EF Core + Npgsql (NetTopologySuite eklentisi)
   │
   ▼
PostgreSQL 16 + PostGIS 3.4
   GiST indeksli geometry kolonu, ST_Within sorguları

Altlıklar: OpenStreetMap + TKGM TUCBS altyapı katmanı (WMS)
```

Tasarım notları:

- **Tüm tipler için tek geometri kolonu.** Nokta, çizgi ve alanlar aynı PostGIS `geometry` kolonunu paylaşır. Ayrı tutulan `GeometryType` kolonu, arayüzün geometrileri yüklemeden katman oluşturmasını sağlar.
- **SRID açıkça atanır.** Leaflet'ten gelen GeoJSON'da SRID yoktur; servis parse ederken PostGIS'e gitmeden önce 4326 atar.
- **Mekansal sorgu LINQ ile.** `Shape.Within(polygon)` ifadesini EF Core `ST_Within`'e çevirir, GiST indeksi sorguyu hızlı tutar.

## Özellikler

- Nokta, çizgi ve alan çizimi
- Her geometriye ad ve açıklama ekleme
- Bilgileri düzenleme, köşe noktalarını sürükleyerek şekli değiştirme
- Geometri tipine göre katmanları açıp kapatma
- TUCBS altyapı WMS katmanı
- Çizilen alanın içindeki tüm geometrileri bulma (`ST_Within`)
- Geliştirme ortamında Swagger arayüzü

## Teknolojiler

| Katman | Teknoloji |
|---|---|
| Backend | .NET 9 Web API |
| Veritabanı | PostgreSQL 16 + PostGIS 3.4 |
| ORM | Entity Framework Core + NetTopologySuite |
| Harita | Leaflet 1.9.4 + Leaflet-Geoman 2.17.0 |
| WMS | TKGM TUCBS |

## API

| Metot | Uç nokta | Açıklama |
|---|---|---|
| GET | `/api/geofeatures` | Tüm geometrileri listele |
| GET | `/api/geofeatures/{id}` | Tek geometri getir |
| POST | `/api/geofeatures` | Geometri ekle |
| PUT | `/api/geofeatures/{id}` | Geometri güncelle |
| DELETE | `/api/geofeatures/{id}` | Geometri sil |
| POST | `/api/geofeatures/spatial-query` | Alan içindeki geometriler (`ST_Within`) |

## Kurulum ve çalıştırma

Gereksinimler: .NET 9 SDK, PostGIS eklentili PostgreSQL 16+.

1. Veritabanını oluştur:

```sql
CREATE DATABASE moskgis;
\c moskgis
CREATE EXTENSION IF NOT EXISTS postgis;
```

2. `MoskGIS.API/appsettings.example.json` dosyasını `MoskGIS.API/appsettings.Development.json` olarak kopyala ve bağlantı cümlesini gir.

3. Migration'ları uygula ve çalıştır:

```bash
cd MoskGIS.API
dotnet ef database update
dotnet run
```

4. http://localhost:5277 adresini aç (Swagger: `/swagger`).

## Proje yapısı

```
MoskGIS.API/
  Controllers/GeoFeaturesController.cs   # REST uç noktaları
  Services/GeoFeatureService.cs          # GeoJSON dönüşümü, CRUD, mekansal sorgu
  Data/AppDbContext.cs                   # EF Core, GiST indeksi
  Models/                                # entity ve DTO'lar
  wwwroot/                               # Leaflet arayüzü
```
