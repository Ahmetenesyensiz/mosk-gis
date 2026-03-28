namespace MoskGIS.API.Models;

// Frontend'den gelen istek — GeoJSON string olarak geometri alıyoruz
public class CreateFeatureDto
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    // Leaflet-Geoman bize GeoJSON üretir: {"type":"Point","coordinates":[...]}
    public string GeoJson { get; set; } = string.Empty;
}

public class UpdateFeatureDto
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string GeoJson { get; set; } = string.Empty;
}

// Frontend'e giden cevap — Geometry nesnesini GeoJSON string'e çevirip gönderiyoruz
public class FeatureResponseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string GeometryType { get; set; } = string.Empty;
    public string GeoJson { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

// Mekansal sorgu için — "şu poligonun içindekileri bul"
public class SpatialQueryDto
{
    public string PolygonGeoJson { get; set; } = string.Empty;
}