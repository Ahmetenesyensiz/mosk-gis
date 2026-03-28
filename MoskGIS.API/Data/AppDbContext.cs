using Microsoft.EntityFrameworkCore;
using MoskGIS.API.Models;

namespace MoskGIS.API.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options) { }

    public DbSet<GeoFeature> GeoFeatures { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<GeoFeature>(entity =>
        {
            entity.ToTable("geo_features"); // PostgreSQL convention: snake_case

            entity.HasKey(e => e.Id);

            entity.Property(e => e.Name)
                  .IsRequired()
                  .HasMaxLength(200);

            entity.Property(e => e.Description)
                  .HasMaxLength(1000);

            entity.Property(e => e.GeometryType)
                  .IsRequired()
                  .HasMaxLength(50);

            // *** Kritik satır ***
            // SRID 4326 = WGS84 = GPS koordinat sistemi
            // Leaflet'ten gelen her koordinat zaten 4326 formatında
            // PostGIS bu bilgiyle mesafe/alan hesaplarını doğru yapabilir
            entity.Property(e => e.Shape)
                  .HasColumnType("geometry(Geometry, 4326)");

            // Shape kolonuna spatial index — ST_Contains sorguları
            // bu index olmadan milyonlarca kayıtta çok yavaş çalışır
            entity.HasIndex(e => e.Shape)
                  .HasMethod("gist"); // PostGIS'in spatial index türü

            entity.Property(e => e.CreatedAt)
                  .HasDefaultValueSql("NOW()");
        });
    }
}