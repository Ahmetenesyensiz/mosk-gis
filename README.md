# MOSK GIS — Harita Tabanlı Geometri Yönetim Uygulaması

Harita üzerinde nokta, çizgi ve alan çizimi yapılabilen, çizimlerin veritabanına kaydedilip yönetilebildiği ve mekansal analizlerin gerçekleştirilebildiği bir web uygulaması.

## Teknolojiler

| Katman | Teknoloji |
|---|---|
| Backend | .NET 9 Web API |
| Veritabanı | PostgreSQL 16 + PostGIS 3.4 |
| ORM | Entity Framework Core + NetTopologySuite |
| Frontend / Harita | Leaflet.js 1.9.4 + Leaflet-Geoman 2.17.0 |
| WMS | TKGM TUCBS Altyapı Servisi |

## Özellikler

- Harita üzerinde **nokta (Point)**, **çizgi (LineString)** ve **alan (Polygon)** çizimi
- Çizimlere **ad ve açıklama** eklenebilmesi
- Geometrilerin **sözel** (ad/açıklama) ve **geometrik** (şekil) olarak düzenlenebilmesi
- Kayıtlı geometrilerin **tip bazında katmanlar** halinde açılıp kapatılabilmesi
- **TUCBS WMS** altlık katmanı (TKGM)
- **PostGIS ST_Within** ile mekansal filtreleme: çizilen alan içindeki geometrileri bulma

## Kurulum

### Gereksinimler

- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- [PostgreSQL 16+](https://www.postgresql.org/download/) ve PostGIS eklentisi

### 1. Veritabanı Kurulumu

PostgreSQL kurulduktan sonra:

```sql
-- psql veya pgAdmin ile bağlan
CREATE DATABASE mosk_gis;

-- mosk_gis veritabanına bağlan
\c mosk_gis

-- PostGIS eklentisini aktif et
CREATE EXTENSION IF NOT EXISTS postgis;
```

### 2. Bağlantı Ayarları

`MoskGIS.API/appsettings.Development.json` dosyasını kendi bilgilerinle güncelle:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=mosk_gis;Username=postgres;Password=SENIN_SIFREN;"
  }
}
```

### 3. Migration Uygula

```bash
cd MoskGIS.API
dotnet ef database update
```

### 4. Uygulamayı Başlat

```bash
dotnet run
```

Tarayıcıda `http://localhost:5000` adresini aç.

## Kullanım

| İşlem | Nasıl Yapılır |
|---|---|
| Çizim ekle | Sol toolbar'dan araç seç (📍 / 〰️ / ⬡), haritaya çiz |
| Ad/Açıklama düzenle | Kart veya popup'tan ✏️ butonuna bas |
| Şekil düzenle | Kart veya popup'tan ⬡ butonuna bas, köşe noktalarını sürükle |
| Katman aç/kapat | Sol paneldeki checkbox'ları kullan |
| WMS katmanı | "TUCBS Altyapı (WMS)" checkbox'ını işaretle |
| Mekansal analiz | "Alan İçindeki Geometrileri Bul" → haritaya alan çiz → Sorguyu Çalıştır |

## Proje Yapısı

```
MoskGIS/
├── MoskGIS.API/
│   ├── Controllers/
│   │   └── GeoFeaturesController.cs   # API uçları
│   ├── Data/
│   │   └── AppDbContext.cs            # EF Core DbContext
│   ├── Models/
│   │   ├── GeoFeature.cs              # Entity
│   │   └── Dtos.cs                    # DTO'lar
│   ├── Services/
│   │   └── GeoFeatureService.cs       # İş mantığı + PostGIS sorguları
│   └── wwwroot/
│       ├── index.html                 # Frontend
│       ├── app.js                     # Leaflet.js + API entegrasyonu
│       └── style.css                  # Arayüz stilleri
└── README.md
```

## API Uçları

| Method | Endpoint | Açıklama |
|---|---|---|
| GET | `/api/geofeatures` | Tüm geometrileri listele |
| GET | `/api/geofeatures/{id}` | Tek geometri getir |
| POST | `/api/geofeatures` | Yeni geometri ekle |
| PUT | `/api/geofeatures/{id}` | Geometri güncelle |
| DELETE | `/api/geofeatures/{id}` | Geometri sil |
| POST | `/api/geofeatures/spatial-query` | Alan içindeki geometrileri bul (ST_Within) |