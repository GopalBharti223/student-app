var builder = WebApplication.CreateBuilder(args);
builder.Services.AddCors();

var app = builder.Build();
app.UseCors(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());

var students = new List<string>
{
    "Asha",
    "Ravi",
    "Meena"
};

app.MapGet("/api/students", () => students);

app.Run("http://localhost:5080");
