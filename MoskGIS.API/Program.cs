using Microsoft.EntityFrameworkCore;
using MoskGIS.API.Data;
using MoskGIS.API.Services;

var builder = WebApplication.CreateBuilder(args);

// DbContext kaydı — UseNpgsql + UseNetTopologySuite birlikte şart
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        npgsqlOptions => npgsqlOptions.UseNetTopologySuite()
        // ↑ Bu satır olmadan EF Core Geometry tipini tanımaz,
        // migration çalışır ama runtime'da patlarsın
    )
);

builder.Services.AddScoped<GeoFeatureService>();
// Scoped = her HTTP request için bir instance üretilir, request bitince dispose edilir
// Singleton olsaydı — DbContext thread-safe değil, patlar
// Transient olsaydı — gereksiz instance üretimi

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

// CORS — Frontend ayrı portta çalışacak (5500 gibi), bunu açmadan
// tarayıcı API isteklerini bloklar
builder.Services.AddCors(options =>
{
    options.AddPolicy("DevPolicy", policy =>
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader());
    // Production'da AllowAnyOrigin yerine şirketin domain'i gelir
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("DevPolicy");
app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();
app.UseDefaultFiles();  // index.html'i otomatik serve eder
app.UseStaticFiles();   // wwwroot klasörünü expose eder

app.Run();