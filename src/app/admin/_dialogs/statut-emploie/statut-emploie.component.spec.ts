import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatutEmploieComponent } from './statut-emploie.component';

describe('StatutEmploieComponent', () => {
  let component: StatutEmploieComponent;
  let fixture: ComponentFixture<StatutEmploieComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatutEmploieComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StatutEmploieComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
