using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;
using NetTopologySuite.IO;
using MoskGIS.API.Data;
using MoskGIS.API.Models;

namespace MoskGIS.API.Services;

public class GeoFeatureService
{
    private readonly AppDbContext _db;
    // GeoJsonReader: GeoJSON string → Geometry nesnesi
    private readonly GeoJsonReader _geoJsonReader;
    // GeoJsonWriter: Geometry nesnesi → GeoJSON string
    private readonly GeoJsonWriter _geoJsonWriter;

    public GeoFeatureService(AppDbContext db)
    {
        _db = db;
        _geoJsonReader = new GeoJsonReader();
        _geoJsonWriter = new GeoJsonWriter();
    }

    // --- Yardımcı metodlar ---

    private Geometry ParseGeoJson(string geoJson)
    {
        var geometry = _geoJsonReader.Read<Geometry>(geoJson);
        // Leaflet'ten gelen GeoJSON'da SRID bilgisi olmaz
        // PostGIS'e hangi koordinat sisteminde olduğunu söylememiz şart
        geometry.SRID = 4326;
        return geometry;
    }

    private FeatureResponseDto ToDto(GeoFeature feature) => new()
    {
        Id = feature.Id,
        Name = feature.Name,
        Description = feature.Description,
        GeometryType = feature.GeometryType,
        GeoJson = _geoJsonWriter.Write(feature.Shape),
        CreatedAt = feature.CreatedAt
    };

    // --- CRUD metodlar ---

    public async Task<List<FeatureResponseDto>> GetAllAsync()
    {
        var features = await _db.GeoFeatures
            .AsNoTracking() // Sadece okuma — EF change tracking'i kapatıyoruz, performans artışı
            .OrderByDescending(f => f.CreatedAt)
            .ToListAsync();

        return features.Select(ToDto).ToList();
    }

    public async Task<FeatureResponseDto?> GetByIdAsync(int id)
    {
        var feature = await _db.GeoFeatures
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == id);

        return feature is null ? null : ToDto(feature);
    }

    public async Task<FeatureResponseDto> CreateAsync(CreateFeatureDto dto)
    {
        var geometry = ParseGeoJson(dto.GeoJson);

        var feature = new GeoFeature
        {
            Name = dto.Name,
            Description = dto.Description,
            Shape = geometry,
            // GeometryType'ı NetTopologySuite'den alıyoruz — frontend'e güvenmiyoruz
            GeometryType = geometry.GeometryType
        };

        _db.GeoFeatures.Add(feature);
        await _db.SaveChangesAsync();

        return ToDto(feature);
    }

    public async Task<FeatureResponseDto?> UpdateAsync(int id, UpdateFeatureDto dto)
    {
        var feature = await _db.GeoFeatures.FindAsync(id);
        if (feature is null) return null;

        var geometry = ParseGeoJson(dto.GeoJson);

        feature.Name = dto.Name;
        feature.Description = dto.Description;
        feature.Shape = geometry;
        feature.GeometryType = geometry.GeometryType;
        feature.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return ToDto(feature);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var feature = await _db.GeoFeatures.FindAsync(id);
        if (feature is null) return false;

        _db.GeoFeatures.Remove(feature);
        await _db.SaveChangesAsync();
        return true;
    }

    // --- Mekansal sorgu ---

    public async Task<List<FeatureResponseDto>> GetFeaturesWithinPolygonAsync(SpatialQueryDto dto)
    {
        var polygon = ParseGeoJson(dto.PolygonGeoJson) as Polygon;
        if (polygon is null)
            throw new ArgumentException("Geçerli bir Polygon GeoJSON gönderilmedi.");

        // EF Core bu sorguyu SQL'e çevirir:
        // WHERE ST_Within("Shape", ST_GeomFromText('POLYGON((...))'))
        // PostGIS sorguyu GiST index üzerinden çalıştırır — çok hızlı
        var features = await _db.GeoFeatures
            .AsNoTracking()
            .Where(f => f.Shape.Within(polygon))
            .ToListAsync();

        return features.Select(ToDto).ToList();
    }
}