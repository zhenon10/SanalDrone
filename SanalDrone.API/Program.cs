var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddHttpClient<SanalDrone.API.Services.TkgmService>();
builder.Services
    .AddHttpClient<SanalDrone.API.Services.TextToSpeechService>(client =>
    {
        client.Timeout = TimeSpan.FromMinutes(5);
    });

builder.Services.AddScoped<SanalDrone.API.Services.DroneVideoEngine>();
builder.Services.AddScoped<SanalDrone.API.Services.RenderService>();
builder.Services.AddSingleton<SanalDrone.API.Services.FolderPickerService>();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

app.UseHttpsRedirection();

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapControllers();

app.Run();