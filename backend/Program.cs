using System.Collections.Concurrent;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddCors();

var app = builder.Build();
app.UseCors(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());

string[] departments = ["Engineering", "Design", "Science", "Commerce"];

// The list lives in memory: it goes back to these names when the backend restarts.
var students = new ConcurrentDictionary<int, Student>();
var lastId = 0;

Add("Asha", "Computer science", "Pune", "Engineering");
Add("Ravi", "Physics", "Patna", "Science");
Add("Meena", "Product design", "Jaipur", "Design");
Add("Gopal", "Artificial intelligence", "Delhi", "Engineering");
Add("Fazil", "Finance", "Lucknow", "Commerce");
Add("Rahul", "Biology", "Bhopal", "Science");
Add("Nisha", "Architecture", "Kolkata", "Design");
Add("Imran", "Accounting", "Hyderabad", "Commerce");
Add("Kavya", "Robotics", "Mysuru", "Engineering");
Add("Joseph", "Economics", "Kochi", "Commerce");
Add("Simran", "Visual design", "Amritsar", "Design");
Add("Arjun", "Chemistry", "Nagpur", "Science");

// All students
app.MapGet("/api/students", () => students.Values.OrderBy(s => s.Id));

// Add one student
app.MapPost("/api/students", (NewStudent input) =>
{
    var name = input.Name?.Trim() ?? "";
    var course = input.Course?.Trim() ?? "";
    var city = input.City?.Trim() ?? "";

    if (name.Length is 0 or > 24) return Results.BadRequest("Write a name, up to 24 letters.");
    if (course.Length is 0 or > 24) return Results.BadRequest("Write a course, up to 24 letters.");
    if (city.Length is 0 or > 24) return Results.BadRequest("Write a city, up to 24 letters.");
    if (!departments.Contains(input.Department)) return Results.BadRequest("Choose a department.");

    var student = Add(name, course, city, input.Department!);
    return Results.Created($"/api/students/{student.Id}", student);
});

// Remove one student
app.MapDelete("/api/students/{id:int}", (int id) =>
    students.TryRemove(id, out _) ? Results.NoContent() : Results.NotFound());

app.Run("http://localhost:5080");

Student Add(string name, string course, string city, string department)
{
    var student = new Student(Interlocked.Increment(ref lastId), name, course, city, department);
    students[student.Id] = student;
    return student;
}

record Student(int Id, string Name, string Course, string City, string Department);
record NewStudent(string? Name, string? Course, string? City, string? Department);
